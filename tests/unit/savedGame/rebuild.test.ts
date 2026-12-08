// Rebuilding a saved game for the results screen (rebuildSavedGame,
// src/domain/modes/savedGame.ts): the rosters, draft history and series as
// they were played, from any shape of row public.games has held.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDraft, createModeDraft, rulesOf, type DraftState, type HistoryEntry } from "@/domain/draft/draft";
import { buildGameRecord } from "@/domain/gameRecord";
import {
  BLACKTOP_BUDGET,
  BLACKTOP_POOL_SIZE,
  BLACKTOP_POSITION_LABELS,
  blacktopTeamStrength,
  simulateBlacktopSeries,
} from "@/domain/modes/blacktop";
import {
  facilityFor,
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITION_LABELS,
  GM_POSITIONS,
  gmTeamStrength,
  simulateGmSeries,
} from "@/domain/modes/fullGm";
import { historyOf, serializeModeRoster, seriesLogOf } from "@/domain/modes/modeRecord";
import { rebuildSavedGame } from "@/domain/modes/savedGame";
import { getPool } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import {
  asRecord,
  baseRow,
  LIVE,
  modeRow,
  PLAYERS,
  playOut,
  ROW_IDS as ids,
  savedSlot as slot,
  viaDb,
} from "../../helpers/savedGame";

function assertRostersMatch(rebuilt: DraftState, played: DraftState, labels: string[]) {
  for (const [side, got, want] of [
    ["user", rebuilt.userRoster, played.userRoster],
    ["cpu", rebuilt.cpuRoster, played.cpuRoster],
  ] as const) {
    assert.equal(got.length, want.length, `${side}: same number of slots`);
    want.forEach((entry, i) => {
      const r = got[i]!;
      assert.equal(r.player.id, entry!.player.id, `${side} slot ${labels[i]}: same player`);
      assert.equal(r.player.name, entry!.player.name);
      assert.equal(r.player.rating, entry!.player.rating, "the rating as it was in that game");
      assert.equal(r.player.teams[0], entry!.player.teams[0]);
      // A season version keeps that season's positions (older games: the player's today).
      assert.deepEqual(
        r.player.positions,
        entry!.player.season ? entry!.player.positions : LIVE.get(entry!.player.id)!.positions,
      );
      assert.equal(r.paid, entry!.paid, `${side} slot ${labels[i]}: same price`);
    });
  }
}

const HISTORY_FIELDS = [
  "round",
  "userBid",
  "cpuBid",
  "userPassed",
  "cpuPassed",
  "winner",
  "amountPaid",
  "tie",
  "coinFlip",
  "autoAwarded",
] as const;

function assertHistoryMatches(rebuilt: HistoryEntry[], played: HistoryEntry[]) {
  assert.equal(rebuilt.length, played.length);
  rebuilt.forEach((h, i) => {
    const p = played[i];
    assert.equal(h.player.id, p.player.id);
    assert.deepEqual(
      HISTORY_FIELDS.map((f) => h[f]),
      HISTORY_FIELDS.map((f) => p[f]),
      `history row ${i + 1}`,
    );
  });
}

type PlayedSeries = {
  games: { game: number; userScore: number; cpuScore: number; userWin: boolean; userHomeCourt?: boolean }[];
  userWins: number;
  cpuWins: number;
  winner: string;
};

function assertSeriesMatches(rebuilt: ReturnType<typeof rebuildSavedGame>["series"], played: PlayedSeries) {
  assert.deepEqual(
    rebuilt.games.map((g) => ({ game: g.game, userScore: g.userScore, cpuScore: g.cpuScore, userWin: g.userWin })),
    played.games.map((g) => ({ game: g.game, userScore: g.userScore, cpuScore: g.cpuScore, userWin: g.userWin })),
  );
  assert.equal(rebuilt.userWins, played.userWins);
  assert.equal(rebuilt.cpuWins, played.cpuWins);
  assert.equal(rebuilt.winner, played.winner);
}

// ── Games played and saved ────────────────────────────────────────

function standardGame(seed: string) {
  const { s, series } = withSeed(seed, () => {
    const s = playOut(createDraft("hall-of-fame", PLAYERS));
    return { s, series: simulateSeries(s.userRoster, s.cpuRoster, s.category) };
  });
  const row = buildGameRecord({
    userId: "u1",
    category: s.category,
    userRoster: s.userRoster,
    cpuRoster: s.cpuRoster,
    history: s.history,
    series,
    recapText: "",
    recapSource: "template",
  });
  return { s, series, row, record: viaDb(asRecord(row as unknown as Record<string, unknown>, "cpu")) };
}

function fullGmGame(seed: string) {
  const { s, series } = withSeed(seed, () => {
    const pool = [...getPool("legends")].sort(() => random("gm-shuffle") - 0.5).slice(0, GM_POOL_SIZE);
    const s = playOut(
      createModeDraft({
        category: "legends",
        pool,
        difficulty: "all-star",
        rules: "full-gm",
        userBudget: GM_BUDGET,
        cpuBudget: GM_BUDGET,
      }),
    );
    return {
      s,
      series: simulateGmSeries(s.userRoster, s.cpuRoster, undefined, s.category, {
        user: s.userBudget,
        cpu: s.cpuBudget,
      }),
    };
  });
  const labels = GM_POSITIONS.map((p) => GM_POSITION_LABELS[p]);
  const userStrength = gmTeamStrength(s.userRoster, s.category) + facilityFor(s.userBudget).bonus;
  const cpuStrength = gmTeamStrength(s.cpuRoster, s.category) + facilityFor(s.cpuBudget).bonus;
  const record = viaDb(
    modeRow({
      mode: "full-gm",
      category: s.category,
      userRoster: serializeModeRoster(s.userRoster, labels),
      cpuRoster: serializeModeRoster(s.cpuRoster, labels),
      userAvgRating: userStrength,
      cpuAvgRating: cpuStrength,
      seriesResult: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
      userWon: series.winner === "user",
      draftHistory: historyOf(s.history),
      seriesLog: seriesLogOf(series),
    }),
  );
  return { s, series, labels, cpuStrength, record };
}

test("a standard game rebuilds with the rosters, history and series that were played", () => {
  const { s, series, row, record } = standardGame("rt-standard");

  const rebuilt = rebuildSavedGame(record);

  assert.equal(rebuilt.draft.rules, "standard");
  assert.equal(rebuilt.draft.phase, "done");
  assert.equal(rebuilt.draft.category, "hall-of-fame");
  assertRostersMatch(rebuilt.draft, s, ["PG", "SG", "SF", "PF", "C"]);
  assertHistoryMatches(rebuilt.draft.history, s.history);
  assertSeriesMatches(rebuilt.series, series);
  assert.equal(rebuilt.userStrength, row.user_final_rating, "strength is the post-chemistry rating");
  assert.equal(rebuilt.cpuStrength, row.cpu_final_rating);
});

test("roster entries rebuilt from a standard game carry the bids of the round each player was won in", () => {
  const { s, record } = standardGame("rt-bids");

  const rebuilt = rebuildSavedGame(record);

  for (const e of [...rebuilt.draft.userRoster, ...rebuilt.draft.cpuRoster]) {
    const won = s.history.filter((h) => h.winner && h.player.id === e!.player.id).at(-1)!;
    assert.equal(e!.userBid, won.userBid);
    assert.equal(e!.cpuBid, won.cpuBid);
    assert.equal(Boolean(e!.auto), won.autoAwarded);
  }
});

test("a Blacktop game rebuilds with its three slots, the game to 21 and its history", () => {
  const { s, series } = withSeed("rt-blacktop", () => {
    const pool = [...getPool("legends")].sort(() => random("bt-shuffle") - 0.5).slice(0, BLACKTOP_POOL_SIZE);
    const s = playOut(
      createModeDraft({
        category: "legends",
        pool,
        difficulty: "starter",
        rules: "blacktop",
        userBudget: BLACKTOP_BUDGET,
        cpuBudget: BLACKTOP_BUDGET,
      }),
    );
    return { s, series: simulateBlacktopSeries(s.userRoster, s.cpuRoster, s.category) };
  });
  const labels = rulesOf(s).slotLabels.map((p) => BLACKTOP_POSITION_LABELS[p] ?? p);
  const userStrength = blacktopTeamStrength(s.userRoster, s.category);
  const record = viaDb(
    modeRow({
      mode: "blacktop",
      category: s.category,
      userRoster: serializeModeRoster(s.userRoster, labels),
      cpuRoster: serializeModeRoster(s.cpuRoster, labels),
      userAvgRating: userStrength,
      cpuAvgRating: blacktopTeamStrength(s.cpuRoster, s.category),
      seriesResult: "1-0",
      userWon: series.winner === "user",
      draftHistory: historyOf(s.history),
      seriesLog: seriesLogOf(series),
    }),
  );

  const rebuilt = rebuildSavedGame(record);

  assert.equal(rebuilt.draft.rules, "blacktop");
  assert.equal(rebuilt.draft.economyBudget, BLACKTOP_BUDGET);
  assert.equal(rebuilt.draft.userRoster.length, 3);
  assertRostersMatch(rebuilt.draft, s, labels);
  assertHistoryMatches(rebuilt.draft.history, s.history);
  assertSeriesMatches(rebuilt.series, series);
  assert.equal(rebuilt.series.games.length, 1);
  assert.equal(rebuilt.userStrength, Number(userStrength.toFixed(2)), "no final rating saved: the average is used");
});

test("a Full GM game rebuilds with all thirteen slots in order, the seven-game series and its history", () => {
  const { s, series, labels, cpuStrength, record } = fullGmGame("rt-fullgm");

  const rebuilt = rebuildSavedGame(record);

  assert.equal(rebuilt.draft.rules, "full-gm");
  assert.equal(rebuilt.draft.economyBudget, GM_BUDGET);
  assert.equal(rebuilt.draft.userRoster.length, 13);
  assertRostersMatch(rebuilt.draft, s, labels);
  assertHistoryMatches(rebuilt.draft.history, s.history);
  assertSeriesMatches(rebuilt.series, series);
  assert.equal(rebuilt.cpuStrength, Number(cpuStrength.toFixed(2)));
});

test("a Full GM game rebuilds with the money each side had left", () => {
  // This seed's CPU finishes with $98 unspent.
  const { s, record } = fullGmGame("rt-fullgm");
  assert.ok(s.cpuBudget > 0, "starting state: money was left");

  const rebuilt = rebuildSavedGame(record);

  assert.equal(rebuilt.draft.userBudget, s.userBudget);
  assert.equal(rebuilt.draft.cpuBudget, s.cpuBudget);
});

test("each rebuilt series game says whether the user had home court", () => {
  const { series, record } = standardGame("rt-home-court");

  const rebuilt = rebuildSavedGame(record);

  assert.deepEqual(
    rebuilt.series.games.map((g) => (g as { userHomeCourt?: boolean }).userHomeCourt),
    series.games.map((g) => g.userHomeCourt),
  );
});

// ── Older and partial rows ────────────────────────────────────────

test("Blacktop and Full GM rows rebuild with their own rules; every other mode, and a row with no mode, with the standard rules", () => {
  const rules = (mode: string | undefined) => {
    const row = baseRow();
    if (mode === undefined) delete row.mode;
    else row.mode = mode;
    return rebuildSavedGame(row).draft.rules;
  };

  assert.equal(rules("blacktop"), "blacktop");
  assert.equal(rules("full-gm"), "full-gm");
  for (const m of ["cpu", "pvp_async", "deficit", "mystery", "made-up-mode", undefined])
    assert.equal(rules(m), "standard");
});

test("a row with no series log takes the wins from the winner-first series score", () => {
  const won = rebuildSavedGame(baseRow({ series_log: null, series_result: "4-2", user_won: true })).series;
  const lost = rebuildSavedGame(baseRow({ series_log: [], series_result: "4-1", user_won: false })).series;

  assert.deepEqual([won.userWins, won.cpuWins, won.winner, won.games.length], [4, 2, "user", 0]);
  assert.deepEqual([lost.userWins, lost.cpuWins, lost.winner], [1, 4, "cpu"]);
});

test("a row with neither a series log nor a series score rebuilds as 0-0", () => {
  const none = rebuildSavedGame(baseRow({ series_log: null, series_result: null })).series;

  assert.deepEqual([none.userWins, none.cpuWins], [0, 0]);
});

test("a row with no final ratings uses the average ratings for team strength", () => {
  const r = rebuildSavedGame(baseRow({ user_final_rating: null }));

  assert.deepEqual([r.userStrength, r.cpuStrength], [70, 68]);
  assert.equal(rebuildSavedGame(baseRow({ user_final_rating: 74.5 })).userStrength, 74.5);
});

test("a row with missing rosters and history rebuilds as empty rather than failing", () => {
  const r = rebuildSavedGame(baseRow({ user_roster: null, cpu_roster: null, draft_history: null }));

  assert.deepEqual([r.draft.userRoster, r.draft.cpuRoster, r.draft.history], [[], [], []]);
});

test("full engine history entries and the older reduced mode rows are both read", () => {
  const r = rebuildSavedGame(
    baseRow({
      draft_history: [
        { player: LIVE.get(ids[0])!, userBid: 5, cpuBid: 3, winner: "user", paid: 5 },
        {
          player: LIVE.get(ids[5])!,
          userBid: 1,
          cpuBid: 4,
          userPassed: false,
          cpuPassed: false,
          winner: "cpu",
          amountPaid: 4,
          tie: false,
          coinFlip: true,
          round: 9,
          autoAwarded: false,
        },
      ],
    }),
  );

  const [a, b] = r.draft.history;
  assert.deepEqual(
    [a.round, a.userBid, a.cpuBid, a.winner, a.amountPaid, a.userPassed, a.tie],
    [1, 5, 3, "user", 5, false, false],
  );
  assert.equal(a.player.name, "P" + ids[0], "the roster's saved snapshot is used for a rostered player");
  assert.deepEqual([b.round, b.amountPaid, b.coinFlip, b.winner], [9, 4, true, "cpu"]);
  assert.equal(r.draft.userRoster[0]!.userBid, 5, "roster entries pick up the bids of the round they were won");
  assert.equal(r.draft.cpuRoster[0]!.cpuBid, 4);
});

test("a history row for a player on neither roster uses the live player's data, and missing numbers read as zero", () => {
  const off = PLAYERS[20];

  const r = rebuildSavedGame(
    baseRow({ draft_history: [{ round: 1, player_id: off.id, player_name: off.name, winner: null }] }),
  );

  const h = r.draft.history[0];
  assert.equal(h.player.id, off.id);
  assert.equal(h.player.rating, off.rating);
  assert.deepEqual(h.player.positions, off.positions);
  assert.deepEqual([h.userBid, h.amountPaid, h.userPassed], [0, 0, false]);
});

test("a saved slot keeps its own rating, team and number over today's player data", () => {
  const live = PLAYERS.find((p) => p.teams.length > 1)!;
  const team = live.teams[1];

  const r = rebuildSavedGame(
    baseRow({ user_roster: [slot(live.id, "PG", { name: "", rating: 55, team, number: 99 })] }),
  );

  const p = r.draft.userRoster[0]!.player;
  assert.equal(p.name, live.name, "an empty saved name falls back to the live name");
  assert.equal(p.rating, 55);
  assert.equal(p.number, 99);
  assert.equal(p.teams[0], team, "the saved team comes first");
  assert.deepEqual([...p.teams].sort(), [...live.teams].sort(), "the other teams follow, without duplicates");
  assert.deepEqual(p.positions, live.positions);
});

test("a saved player no longer in the player data rebuilds from the snapshot alone", () => {
  const r = rebuildSavedGame(
    baseRow({
      user_roster: [slot(999_999, "SF", { name: "Gone", team: "BOS", number: 7 }), slot(999_998, "Guard")],
    }),
  );

  const [a, b] = r.draft.userRoster.map((e) => e!.player);
  assert.deepEqual([a.name, a.rating, a.teams, a.number, a.positions], ["Gone", 70, ["BOS"], 7, ["SF"]]);
  assert.deepEqual(b.positions, [], "a non-standard slot label gives no position");
  assert.deepEqual(b.teams, []);
});

test("a saved slot with no price falls back to what the history says was paid", () => {
  const r = rebuildSavedGame(
    baseRow({
      user_roster: [slot(ids[0], "PG", { bid_amount: undefined as unknown as number })],
      draft_history: [{ round: 1, player_id: ids[0], player_name: "x", winner: "user", amount_paid: 6 }],
    }),
  );

  assert.equal(r.draft.userRoster[0]!.paid, 6);
});

// ── Corrupt rows ──────────────────────────────────────────────────

test("unreadable history rows are dropped and the rest are kept", () => {
  const r = rebuildSavedGame(
    baseRow({
      draft_history: [
        null,
        "junk",
        42,
        { player: { name: "no id" } },
        { player_name: "no id either" },
        { player_id: "7", player_name: "id as text" },
        { round: 3, player_id: ids[1], player_name: "x", user_bid: 2, cpu_bid: 1, winner: "user", amount_paid: 2 },
      ],
    }),
  );

  assert.equal(r.draft.history.length, 1);
  assert.equal(r.draft.history[0].player.id, ids[1]);
  assert.equal(r.draft.history[0].round, 3);
});

test("a draft history that isn't a list rebuilds as no history", () => {
  for (const draft_history of ["junk", { 0: {} }, 5]) {
    assert.deepEqual(rebuildSavedGame(baseRow({ draft_history })).draft.history, [], JSON.stringify(draft_history));
  }
});

test("a series log that isn't a list falls back to the series score", () => {
  const s = rebuildSavedGame(baseRow({ series_log: "junk", series_result: "4-3", user_won: false })).series;

  assert.deepEqual([s.games.length, s.userWins, s.cpuWins], [0, 3, 4]);
});

test("a roster with a null slot or a null series game throws (the page shows 'Game not found')", () => {
  assert.throws(() => rebuildSavedGame(baseRow({ user_roster: [null] })), TypeError);
  assert.throws(() => rebuildSavedGame(baseRow({ series_log: [null] })), TypeError);
});

test("a saved One-Man Show or Snake Draft game rebuilds marked as its mode, so its results show the star and the picks", () => {
  const { record } = standardGame("rt-mode-flags");

  const oneMan = rebuildSavedGame({ ...record, mode: "one-man-show" }).draft;
  const snake = rebuildSavedGame({ ...record, mode: "snake-draft" }).draft;
  const standard = rebuildSavedGame(record).draft;

  assert.equal(oneMan.oneManShow, true);
  assert.ok(snake.snake, "snake draft");
  assert.equal(standard.oneManShow, undefined);
  assert.equal(standard.snake, undefined);
});
