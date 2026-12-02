import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "@/content/players.json";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  createDraft,
  createModeDraft,
  placeUserPick,
  rulesOf,
  submitUserAction,
  type DraftState,
  type HistoryEntry,
} from "@/domain/draft/draft";
import { buildGameRecord, serializeDraftHistory, type GameRecord, type SavedRosterSlot } from "@/domain/gameRecord";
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
import { rebuildSavedGame, rulesForMode } from "@/domain/modes/savedGame";
import { getPool } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import type { Player, RosterEntry } from "@/domain/types";

const PLAYERS = playersData as Player[];
const LIVE = new Map(PLAYERS.map((p) => [p.id, p]));

/** Plays a CPU draft to the end with a fixed scripted user (same approach as tests/golden.ts). */
function playOut(start: DraftState): DraftState {
  let s = start;
  for (let guard = 0; guard < 1000 && s.phase !== "done"; guard++) {
    if (s.phase === "bidding") {
      const p = s.currentPlayer!;
      const r = (p.rating * 7 + s.history.length) % 10;
      if (s.userBudget > 0 && r < 2) s = submitUserAction(s, { passed: true });
      else {
        const share = Math.max(1, Math.round((s.economyBudget ?? 25) / 8));
        s = submitUserAction(s, { passed: false, amount: Math.min(s.userBudget, share + (r % 3) - 1) });
      }
    } else if (s.phase === "revealing") s = advanceAfterReveal(s);
    else if (s.phase === "placing") s = placeUserPick(s, s.placementOptions![0]);
    else if (s.phase === "auto-awarding") s = awardNextFreePlayer(s);
  }
  assert.equal(s.phase, "done", "the scripted draft finishes");
  return s;
}

function asRecord(row: Record<string, unknown>, mode: string): GameRecord {
  return {
    id: "g1",
    played_at: "2026-11-01T00:00:00Z",
    user_id: "u1",
    recap_text: null,
    recap_source: null,
    mode,
    ...row,
  } as GameRecord;
}

/** The row data/modeSave.ts writes, given the params a mode page passes it. */
function modeRow(p: {
  mode: string;
  category: string;
  userRoster: SavedRosterSlot[];
  cpuRoster: SavedRosterSlot[];
  userAvgRating: number;
  cpuAvgRating: number;
  seriesResult: string;
  userWon: boolean;
  draftHistory: unknown[];
  seriesLog: unknown[];
}): GameRecord {
  return asRecord(
    {
      category: p.category,
      user_roster: p.userRoster,
      cpu_roster: p.cpuRoster,
      user_avg_rating: Number(p.userAvgRating.toFixed(2)),
      cpu_avg_rating: Number(p.cpuAvgRating.toFixed(2)),
      series_result: p.seriesResult,
      user_won: p.userWon,
      draft_history: p.draftHistory,
      series_log: p.seriesLog,
    },
    p.mode,
  );
}

/** JSON round trip, as the row goes through Postgres jsonb and back. */
const viaDb = (g: GameRecord): GameRecord => JSON.parse(JSON.stringify(g));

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

function assertHistoryMatches(rebuilt: HistoryEntry[], played: HistoryEntry[]) {
  assert.equal(rebuilt.length, played.length);
  rebuilt.forEach((h, i) => {
    const p = played[i];
    assert.equal(h.player.id, p.player.id);
    assert.deepEqual(
      [
        h.round,
        h.userBid,
        h.cpuBid,
        h.userPassed,
        h.cpuPassed,
        h.winner,
        h.amountPaid,
        h.tie,
        h.coinFlip,
        h.autoAwarded,
      ],
      [
        p.round,
        p.userBid,
        p.cpuBid,
        p.userPassed,
        p.cpuPassed,
        p.winner,
        p.amountPaid,
        p.tie,
        p.coinFlip,
        p.autoAwarded,
      ],
      `history row ${i + 1}`,
    );
  });
}

function assertSeriesMatches(
  rebuilt: ReturnType<typeof rebuildSavedGame>["series"],
  played: {
    games: { game: number; userScore: number; cpuScore: number; userWin: boolean }[];
    userWins: number;
    cpuWins: number;
    winner: string;
  },
) {
  assert.deepEqual(
    rebuilt.games,
    played.games.map((g) => ({ game: g.game, userScore: g.userScore, cpuScore: g.cpuScore, userWin: g.userWin })),
  );
  assert.equal(rebuilt.userWins, played.userWins);
  assert.equal(rebuilt.cpuWins, played.cpuWins);
  assert.equal(rebuilt.winner, played.winner);
}

// ── modeRecord.ts ─────────────────────────────────────────────────

const entry = (p: Partial<Player> & { id: number }, paid: number): RosterEntry => ({
  player: {
    name: "X",
    number: 0,
    positions: ["PG"],
    era: "",
    teams: [],
    rating: 80,
    accolades: [],
    categories: [],
    ...p,
  },
  paid,
  userBid: paid,
  cpuBid: 0,
});

test("a mode roster saves each filled slot with its label, price, first team and number", () => {
  const roster = [
    entry({ id: 1, name: "A", rating: 91, teams: ["LAL", "MIA"], number: 23 }, 7),
    null,
    entry({ id: 2, rating: 85 }, 3),
  ];
  const saved = serializeModeRoster(roster, ["Guard", "Wing"]);
  assert.equal(saved.length, 2, "empty slots are left out");
  assert.deepEqual(saved[0], {
    player_id: 1,
    name: "A",
    rating: 91,
    position_assigned: "Guard",
    bid_amount: 7,
    effective_rating: 91,
    team: "LAL",
    number: 23,
  });
  assert.equal(saved[1].position_assigned, "Slot 3", "a slot with no label is named by its number");
  assert.equal(saved[1].team, null);
});

test("a mode's series log is saved in the standard snake_case shape, home court false when unknown", () => {
  const log = seriesLogOf({
    games: [
      { game: 1, userScore: 21, cpuScore: 18, userWin: true },
      { game: 2, userScore: 90, cpuScore: 99, userWin: false, userHomeCourt: true },
    ],
  });
  assert.deepEqual(log, [
    { game: 1, user_score: 21, cpu_score: 18, user_win: true, user_home_court: false },
    { game: 2, user_score: 90, cpu_score: 99, user_win: false, user_home_court: true },
  ]);
});

test("a mode's draft history is saved in the same shape as the standard game's", () => {
  const s = withSeed("hist", () => playOut(createDraft("hall-of-fame", PLAYERS)));
  assert.deepEqual(historyOf(s.history), serializeDraftHistory(s.history));
});

// ── Round trips ───────────────────────────────────────────────────

test("a standard game rebuilds with the rosters, history and series that were played", () => {
  const { s, series } = withSeed("rt-standard", () => {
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
  const record = viaDb(asRecord(row as unknown as Record<string, unknown>, "cpu"));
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
  const s = withSeed("rt-bids", () => playOut(createDraft("hall-of-fame", PLAYERS)));
  const series = withSeed("rt-bids-sim", () => simulateSeries(s.userRoster, s.cpuRoster));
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
  const rebuilt = rebuildSavedGame(viaDb(asRecord(row as unknown as Record<string, unknown>, "cpu")));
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
  const { s, series } = withSeed("rt-fullgm", () => {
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
  const rebuilt = rebuildSavedGame(record);

  assert.equal(rebuilt.draft.rules, "full-gm");
  assert.equal(rebuilt.draft.economyBudget, GM_BUDGET);
  assert.equal(rebuilt.draft.userRoster.length, 13);
  assertRostersMatch(rebuilt.draft, s, labels);
  assertHistoryMatches(rebuilt.draft.history, s.history);
  assertSeriesMatches(rebuilt.series, series);
  assert.equal(rebuilt.cpuStrength, Number(cpuStrength.toFixed(2)));
});

// ── Older and partial rows ────────────────────────────────────────

const slot = (id: number, pos: string, extra: Partial<SavedRosterSlot> = {}): SavedRosterSlot => ({
  player_id: id,
  name: `P${id}`,
  rating: 70,
  position_assigned: pos,
  bid_amount: 2,
  effective_rating: 70,
  team: null,
  number: null,
  ...extra,
});

const ids = PLAYERS.slice(0, 10).map((p) => p.id);
const baseRow = (over: Record<string, unknown> = {}): GameRecord =>
  asRecord(
    {
      category: "hall-of-fame",
      user_roster: ids.slice(0, 5).map((id, i) => slot(id, ["PG", "SG", "SF", "PF", "C"][i])),
      cpu_roster: ids.slice(5).map((id, i) => slot(id, ["PG", "SG", "SF", "PF", "C"][i])),
      user_avg_rating: 70,
      cpu_avg_rating: 68,
      series_result: "4-2",
      user_won: true,
      draft_history: [],
      series_log: [],
      ...over,
    },
    "cpu",
  );

test("modes other than Blacktop and Full GM (and rows with no mode) rebuild with the standard rules", () => {
  assert.equal(rulesForMode("blacktop"), "blacktop");
  assert.equal(rulesForMode("full-gm"), "full-gm");
  for (const m of ["cpu", "pvp_async", "deficit", "mystery", undefined]) assert.equal(rulesForMode(m), "standard");
  const noMode = baseRow();
  delete noMode.mode;
  assert.equal(rebuildSavedGame(noMode).draft.rules, "standard");
});

test("a row with no series log takes the wins from the winner-first series score", () => {
  const won = rebuildSavedGame(baseRow({ series_log: null, series_result: "4-2", user_won: true })).series;
  assert.deepEqual([won.userWins, won.cpuWins, won.winner, won.games.length], [4, 2, "user", 0]);
  const lost = rebuildSavedGame(baseRow({ series_log: [], series_result: "4-1", user_won: false })).series;
  assert.deepEqual([lost.userWins, lost.cpuWins, lost.winner], [1, 4, "cpu"]);
  const none = rebuildSavedGame(baseRow({ series_log: null, series_result: null })).series;
  assert.deepEqual([none.userWins, none.cpuWins], [0, 0]);
});

test("a row with no final ratings uses the average ratings for team strength", () => {
  const r = rebuildSavedGame(baseRow({ user_final_rating: null }));
  assert.equal(r.userStrength, 70);
  assert.equal(r.cpuStrength, 68);
  assert.equal(rebuildSavedGame(baseRow({ user_final_rating: 74.5 })).userStrength, 74.5);
});

test("a row with missing rosters and history rebuilds as empty rather than failing", () => {
  const r = rebuildSavedGame(baseRow({ user_roster: null, cpu_roster: null, draft_history: null }));
  assert.deepEqual(r.draft.userRoster, []);
  assert.deepEqual(r.draft.cpuRoster, []);
  assert.deepEqual(r.draft.history, []);
});

test("full engine history entries and the older reduced mode rows are both read", () => {
  const live = LIVE.get(ids[0])!;
  const r = rebuildSavedGame(
    baseRow({
      draft_history: [
        { player: live, userBid: 5, cpuBid: 3, winner: "user", paid: 5 },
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

test("unreadable history rows are dropped and the rest are kept", () => {
  const r = rebuildSavedGame(
    baseRow({
      draft_history: [
        null,
        "junk",
        { player: { name: "no id" } },
        { player_name: "no id either" },
        { round: 3, player_id: ids[1], player_name: "x", user_bid: 2, cpu_bid: 1, winner: "user", amount_paid: 2 },
      ],
    }),
  );
  assert.equal(r.draft.history.length, 1);
  assert.equal(r.draft.history[0].player.id, ids[1]);
  assert.equal(r.draft.history[0].round, 3);
});

test("a history row for a player on neither roster uses the live player's data", () => {
  const off = PLAYERS[20];
  const r = rebuildSavedGame(
    baseRow({ draft_history: [{ round: 1, player_id: off.id, player_name: off.name, winner: null }] }),
  );
  const h = r.draft.history[0];
  assert.equal(h.player.id, off.id);
  assert.equal(h.player.rating, off.rating);
  assert.deepEqual(h.player.positions, off.positions);
  assert.deepEqual([h.userBid, h.amountPaid, h.userPassed], [0, 0, false], "missing numbers read as zero");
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

// ── What can't be rebuilt ─────────────────────────────────────────

test("a roster with a null slot or a null series game throws (the page shows 'Game not found')", () => {
  assert.throws(() => rebuildSavedGame(baseRow({ user_roster: [null] })), TypeError);
  assert.throws(() => rebuildSavedGame(baseRow({ series_log: [null] })), TypeError);
});
