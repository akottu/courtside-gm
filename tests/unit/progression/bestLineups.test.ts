/**
 * Action: a GM's best teams on their profile (src/domain/progression/bestLineups.ts): the highest-rated
 * lineup overall, in the Daily Draft, Weekly Challenge and Mode of the Week, and in each mode, each as
 * seats on a court (spots, labels, prices, penalties, Full GM roles); and the Franchise team shown.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentModeWeek, easternDay, modeWeekDay } from "@/domain/progression/modeOfTheWeek";
import {
  bestFranchiseMonth,
  bestLineups,
  courtSpots,
  franchiseLineupSeats,
  isModeOfTheWeekGame,
  lineupSeats,
  vsPoolLine,
  modeIdOf,
  resultLine,
  seatScale,
} from "@/domain/progression/bestLineups";
import { GM_POSITIONS } from "@/domain/modes/fullGm";
import { allCoaches, coachView } from "@/domain/modes/franchiseCoach";
import { COACH } from "@/domain/draft/adjustments";
import { ceilingOf } from "@/domain/players/poolCeiling";
import { baseRow, LIVE, PLAYERS, savedSlot } from "../../helpers/savedGame";

const AT = "2026-12-08T18:00:00Z";
const row = (id: string, rating: number, over: Record<string, unknown> = {}) =>
  baseRow({ id, user_avg_rating: rating, played_at: AT, category: "hall-of-fame", challenge_week: null, ...over });
const keys = (games: ReturnType<typeof row>[]) => bestLineups(games).map((l) => `${l.key}:${l.game.id}`);

// ── Happy ────────────────────────────────────────────────────────────

test("each mode played gets its highest-rated lineup, Standard first, then the catalog's order", () => {
  const games = [
    row("std-low", 80),
    row("std-high", 90),
    row("gm", 95, { mode: "full-gm" }),
    row("bt", 85, { mode: "blacktop" }),
  ];
  assert.deepEqual(keys(games), ["standard:std-high", "blacktop:bt", "full-gm:gm"]);
});

test("a Standard game on its day's Daily Draft pool is the Daily Draft too; a challenge week's game is the Weekly Challenge, not Standard", () => {
  const daily = row("daily", 70, { category: dailyTheme(new Date(AT)).theme.id });
  const weekly = row("weekly", 99, { challenge_week: "2026-W50" });
  assert.deepEqual(keys([daily, weekly]), ["standard:daily", "daily:daily", "weekly:weekly"]);
});

test("a game in its week's mode on that day's pool is the Mode of the Week", () => {
  const at = new Date(AT);
  const week = currentModeWeek(at);
  const g = row("motw", 88, { mode: week.mode, category: modeWeekDay(week, easternDay(at)).pool });
  assert.ok(isModeOfTheWeekGame(g));
  assert.ok(keys([g]).includes("mode-week:motw"));
  assert.equal(isModeOfTheWeekGame({ ...g, category: "no-such-pool" }), false);
});

test("a head-to-head game counts in its match's mode, against the CPU games there, and says who it was against", () => {
  const h2hBt = row("h2h-bt", 92, { mode: "pvp_async", match_mode: "blacktop", opponent_name: "Akash" });
  const cpuBt = row("cpu-bt", 85, { mode: "blacktop" });
  const h2hStd = row("h2h-std", 80, { mode: "pvp_live", match_mode: "standard", opponent_name: "Ruda" });
  const lineups = bestLineups([h2hBt, cpuBt, h2hStd]);
  assert.deepEqual(
    lineups.map((l) => `${l.key}:${l.game.id}`),
    ["standard:h2h-std", "blacktop:h2h-bt"],
  );
  assert.match(lineups[1].sub, / · vs Akash$/);
  assert.equal(modeIdOf(h2hBt), "blacktop");
});

test("each mode's best team is the best for its pool: closer to a weaker pool's top 5 beats a higher rating in a stronger pool", () => {
  const hof = ceilingOf("hall-of-fame", 5)!;
  const modern = ceilingOf("modern-day", 5)!;
  assert.ok(hof - modern > 3, "the test needs two pools at least 3 apart");
  const strong = row("strong", hof - 3, { category: "hall-of-fame" });
  const weak = row("weak", modern - 1, { category: "modern-day" });
  const [standard] = bestLineups([strong, weak]);
  assert.equal(standard.game.id, "weak");
  assert.equal(standard.belowCeiling, 1);
  assert.equal(vsPoolLine(standard), "1.0 below the pool's top 5");
});

test("a Blacktop team is measured against its pool's top 3, and can beat it", () => {
  const top3 = ceilingOf("hall-of-fame", 3)!;
  const [bt] = bestLineups([row("bt", top3 + 0.5, { mode: "blacktop" })]);
  assert.equal(bt.belowCeiling, -0.5);
  assert.equal(vsPoolLine(bt), "0.5 above the pool's top 3");
});

test("a lineup's seats: labels without 'Start', prices, and the out-of-position penalty it was saved with", () => {
  const ids = PLAYERS.slice(0, 5).map((p) => p.id);
  const g = row("s", 80, {
    user_roster: ids.map((id, i) =>
      savedSlot(id, ["PG", "SG", "SF", "PF", "C"][i], {
        rating: 90,
        effective_rating: i === 4 ? 87 : 90,
        bid_amount: i,
      }),
    ),
  });
  const seats = lineupSeats(g);
  assert.deepEqual(
    seats.map((s) => [s.label, s.paid, s.penalty, s.player.id]),
    ids.map((id, i) => [["PG", "SG", "SF", "PF", "C"][i], i, i === 4 ? 3 : 0, id]),
  );
  assert.equal(seats[0].note, undefined);
});

test("a Blacktop lineup is labelled guard, wing, big, against the CPU or head to head", () => {
  const ids = PLAYERS.slice(0, 3).map((p) => p.id);
  const roster = ids.map((id, i) => savedSlot(id, ["PG", "SG", "SF"][i]));
  for (const over of [{ mode: "blacktop" }, { mode: "pvp_async", match_mode: "blacktop" }]) {
    const seats = lineupSeats(row("bt", 90, { ...over, user_roster: roster }));
    assert.deepEqual(
      seats.map((s) => s.label),
      ["G", "W", "B"],
      JSON.stringify(over),
    );
  }
});

test("a Full GM lineup is labelled by its 13 spots and carries the Star's ×2 chip", () => {
  const ids = PLAYERS.slice(0, 13).map((p) => p.id);
  const g = row("gm", 95, {
    mode: "full-gm",
    user_roster: ids.map((id, i) => savedSlot(id, i < 5 ? `Start ${GM_POSITIONS[i]}` : "Bench", { rating: 99 - i })),
  });
  const seats = lineupSeats(g);
  assert.deepEqual(
    seats.map((s) => s.label),
    [...GM_POSITIONS],
  );
  assert.equal(seats.filter((s) => s.note?.tone === "star").length, 1);
});

test("starters stand at their spots: point guard at the top, wings on the wings, PF left of the rim, C right", () => {
  const [pg, sg, sf, pf, c] = courtSpots(["PG", "SG", "SF", "PF", "C"]);
  assert.ok(pg.y > sg.y && sg.y > pf.y, "the guard is farthest from the rim, the bigs nearest");
  assert.ok(sf.x < 50 && sg.x > 50 && pf.x < 50 && c.x > 50);
});

// The Franchise roster's court beside its bench: about 500 px across (50:47), cards 128 x 165.
const FIVE = courtSpots(["PG", "SG", "SF", "PF", "C"]);
const COURT = { width: 500, height: 470 };
/** Whether any two cards, scaled by `s`, overlap at their spots. */
const overlap = (court: typeof COURT, card: { width: number; height: number }, s: number) =>
  FIVE.some((a, i) =>
    FIVE.slice(i + 1).some(
      (b) =>
        (Math.abs(a.x - b.x) / 100) * court.width < card.width * s &&
        (Math.abs(a.y - b.y) / 100) * court.height < card.height * s,
    ),
  );

test("cards too big for their court shrink, all by the same amount, until no two overlap", () => {
  const card = { width: 128, height: 165 };
  assert.ok(overlap(COURT, card, 1), "at full size the wing and the big beside him overlap");
  const s = seatScale(FIVE, COURT, card);
  assert.ok(s < 1 && s > 0.5, `shrunk, not shrunk away: ${s}`);
  assert.ok(!overlap(COURT, card, s), "shrunk, none overlap");
});

test("cards that already fit their court keep their size", () => {
  assert.equal(seatScale(FIVE, { width: 1100, height: 1034 }, { width: 128, height: 165 }), 1);
});

test("before the court or the cards are laid out (no size yet), nothing shrinks", () => {
  assert.equal(seatScale(FIVE, { width: 0, height: 0 }, { width: 128, height: 165 }), 1);
  assert.equal(seatScale(FIVE, COURT, { width: 0, height: 0 }), 1);
});

test("a Blacktop three spreads out: the guard on top, the wing on the left wing, the big right of the rim", () => {
  const [, , sf, , c] = courtSpots(["PG", "SG", "SF", "PF", "C"]);
  const [g, w, b] = courtSpots(["G", "W", "B"]);
  assert.deepEqual([w, b], [sf, c]);
  assert.ok(w.x < 50 && b.x > 50, "the wing and the big on opposite sides of the guard");
  assert.ok(g.y > w.y);
  assert.deepEqual(courtSpots(["Guard", "Wing", "Big"]), [g, w, b]);
});

test("the Franchise team shown is the best-scoring finished month", () => {
  const team = (month: string) => ({ month, roster: [{ player_id: PLAYERS[0].id }], coach: null });
  const pick = bestFranchiseMonth(
    [team("2026-12"), team("2026-11"), team("2026-10")],
    [
      { month: "2026-11", rank: 2, score: 90, teams: 10 },
      { month: "2026-10", rank: 1, score: 95, teams: 8 },
    ],
    "2026-12",
  );
  assert.equal(pick?.team.month, "2026-10");
  assert.equal(pick?.result?.rank, 1);
});

test("a Franchise team's players are seated as in Full GM, with what each cost", () => {
  const ids = PLAYERS.slice(0, 6).map((p) => p.id);
  const seats = franchiseLineupSeats(
    { month: "2026-12", roster: ids.map((id, i) => ({ player_id: id, paid: i + 1 })), coach: null },
    (id) => LIVE.get(id) ?? null,
  );
  assert.equal(seats.length, 6);
  assert.deepEqual(new Set(seats.map((s) => s.player.id)), new Set(ids));
  for (const s of seats) assert.equal(s.paid, ids.indexOf(s.player.id) + 1);
  assert.deepEqual(
    seats.slice(0, 5).map((s) => s.label),
    ["PG", "SG", "SF", "PF", "C"],
  );
});

test("a Franchise team's seats count its coach: one more teammate of his team's players, and his lift on the seats his style reaches", () => {
  const coach = allCoaches().find((c) => Array.from(LIVE.values()).filter((p) => p.teams[0] === c.team).length >= 1)!;
  const his = Array.from(LIVE.values())
    .filter((p) => p.teams[0] === coach.team)
    .slice(0, 1);
  const others = Array.from(LIVE.values())
    .filter((p) => p.teams[0] !== coach.team)
    .slice(0, 4);
  const roster = [...his, ...others].map((p) => ({ player_id: p.id, paid: 1 }));
  const playerOf = (id: number) => LIVE.get(id) ?? null;
  const without = franchiseLineupSeats({ month: "2026-12", roster, coach: null }, playerOf);
  const seats = franchiseLineupSeats({ month: "2026-12", roster, coach: { id: coach.id } }, playerOf);
  // His team's one player and the coach make a pair: +2 for that player, none without the coach.
  const mine = (list: typeof seats) => list.find((s) => s.player.id === his[0].id)!;
  assert.equal(mine(without).chem, 0);
  assert.equal(mine(seats).chem, 2);
  const lifted = seats.filter((s) => s.extra?.length);
  assert.ok(lifted.length > 0, "his style lifts some seat");
  // His lift counts his own chemistry with that player (+2): more than his lift alone.
  const lift = coachView(coach, undefined, his).boost;
  assert.ok(lift > coachView(coach).boost);
  for (const s of lifted) assert.deepEqual(s.extra, [{ label: COACH, amount: lift }]);
  assert.ok(without.every((s) => !s.extra));
});

test("the result line: Won or Lost and the series score; a one-game mode is just Won or Lost", () => {
  assert.deepEqual(
    [
      resultLine({ user_won: true, series_result: "4-2" }),
      resultLine({ user_won: false, series_result: "3-4" }),
      resultLine({ user_won: true, series_result: "1-0" }),
    ],
    ["Won 4–2", "Lost 3–4", "Won"],
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a game from a pool that's gone is measured against the highest ceiling, and says nothing about its pool", () => {
  const gone = row("gone", 97, { category: "no-such-pool" });
  const known = row("known", ceilingOf("modern-day", 5)! - 1, { category: "modern-day" });
  const [standard] = bestLineups([gone, known]);
  assert.equal(standard.game.id, "known", "97 in an unknown pool is 2 below the top ceiling (99)");
  const [alone] = bestLineups([gone]);
  assert.equal(alone.belowCeiling, null);
  assert.equal(vsPoolLine(alone), null);
});

test("a head-to-head game whose mode isn't known, and an empty roster, aren't anyone's best team; no games, no teams", () => {
  assert.deepEqual(keys([row("pvp", 99, { mode: "pvp_async" }), row("empty", 99, { user_roster: [] })]), []);
  assert.deepEqual(bestLineups([]), []);
});

test("a head-to-head game is never the Daily Draft, Weekly Challenge or Mode of the Week, even on that day's pool", () => {
  const at = new Date(AT);
  const week = currentModeWeek(at);
  const motwPool = modeWeekDay(week, easternDay(at)).pool;
  const games = [
    row("h2h-daily", 99, { mode: "pvp_async", match_mode: "standard", category: dailyTheme(at).theme.id }),
    row("h2h-motw", 99, { mode: "pvp_async", match_mode: week.mode, category: motwPool }),
  ];
  const got = keys(games);
  assert.ok(!got.some((k) => k.startsWith("daily:") || k.startsWith("weekly:") || k.startsWith("mode-week:")));
});

test("a GM who hasn't finished a month shows this month's team so far; none with no players", () => {
  const now = { month: "2026-12", roster: [{ player_id: PLAYERS[0].id }], coach: null };
  assert.deepEqual(bestFranchiseMonth([now], [], "2026-12"), { team: now, result: null });
  assert.equal(bestFranchiseMonth([{ ...now, roster: [] }], [], "2026-12"), null);
  assert.equal(bestFranchiseMonth([{ ...now, month: "2026-10" }], [], "2026-12"), null);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a row from before modes is Standard; an unknown position takes the next free spot", () => {
  assert.equal(modeIdOf({ mode: undefined }), "standard");
  assert.equal(modeIdOf({ mode: "cpu" }), "standard");
  const spots = courtSpots(["PG", "??", "PG"]);
  assert.equal(new Set(spots.map((s) => `${s.x},${s.y}`)).size, 3);
});

test("a Franchise roster line for a player who isn't in the game is left out", () => {
  const seats = franchiseLineupSeats(
    { month: "2026-12", roster: [{ player_id: PLAYERS[0].id }, { player_id: -1 }], coach: null },
    (id) => LIVE.get(id) ?? null,
  );
  assert.deepEqual(
    seats.map((s) => s.player.id),
    [PLAYERS[0].id],
  );
});
