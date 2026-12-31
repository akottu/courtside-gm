/**
 * Action: one saved game is read for the weekly features (src/domain/progression/weekGame weekGameFromRecord): its
 * mode, money, roster, scores, best single game, biggest share of the points and biggest bid, from the row alone.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDraft } from "@/domain/draft/draft";
import { buildGameRecord, type GameRecord } from "@/domain/gameRecord";
import { rebuildSavedGame } from "@/domain/modes/savedGame";
import { weekGameFromRecord, type WeekGameRecord } from "@/domain/progression/weekGame";
import { withSeed } from "@/domain/rng";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import { simulateSeries } from "@/domain/simulation/simulation";
import { PLAYERS, baseRow, playOut, savedSlot } from "../../../helpers/savedGame";

/** A Standard CPU game played to the end and saved the way the game page saves it. */
const played = (seed: string): WeekGameRecord =>
  withSeed(seed, () => {
    const draft = playOut(createDraft("hall-of-fame", PLAYERS));
    const series = simulateSeries(draft.userRoster, draft.cpuRoster, "hall-of-fame");
    const row = buildGameRecord({
      userId: "ann",
      category: "hall-of-fame",
      userRoster: draft.userRoster,
      cpuRoster: draft.cpuRoster,
      history: draft.history,
      series,
      recapText: "",
      recapSource: "template",
    });
    return { ...row, id: "g1", mode: "cpu", played_at: "2026-12-23T15:00:00Z" } as unknown as WeekGameRecord;
  });
const rec = (over: Record<string, unknown>) =>
  ({ ...baseRow(over), played_at: "2026-12-23T15:00:00Z" }) as unknown as WeekGameRecord;

// ── Happy path ────────────────────────────────────────────────────────────────

test("a played CPU game gives its money, roster, scores and the series' standouts", () => {
  const r = played("week-game-1");
  const g = weekGameFromRecord(r);
  const rebuilt = rebuildSavedGame({ ...r, mode: "standard" } as GameRecord);
  const boxes = draftBoxScores(rebuilt.draft, rebuilt.series.games);
  const lines = boxes.flatMap((b) => [...b.user.lines, ...b.cpu.lines]);

  assert.deepEqual([g.mode, g.h2h, g.budget, g.opponentName], ["standard", false, 25, "CPU"]);
  assert.equal(
    g.spent,
    (r.user_roster ?? []).reduce((s, slot) => s + (slot.bid_amount ?? 0), 0),
  );
  assert.deepEqual(
    g.roster.map((p) => p.name),
    (r.user_roster ?? []).map((s) => s.name),
  );
  assert.equal(g.scores.length, rebuilt.series.games.length);
  assert.equal(g.topGame?.pts, Math.max(...lines.map((l) => l.pts)));
  // The biggest share is one of his own players' share of his own team's points.
  const mine = boxes.flatMap((b) => b.user.lines);
  const teamPts = boxes.reduce((s, b) => s + b.user.pts, 0);
  const byName = new Map<string, number>();
  for (const l of mine) byName.set(l.name, (byName.get(l.name) ?? 0) + l.pts);
  assert.equal(g.topShare?.share, Math.max(...Array.from(byName.values())) / teamPts);
  assert.ok(byName.has(g.topShare?.name ?? ""), "one of his players");
  const paid = rebuilt.draft.history.filter((h) => h.winner).map((h) => h.amountPaid);
  assert.equal(g.topBid?.amount, Math.max(...paid));
});

test("a head-to-head game's mode is its match mode; a CPU game's is its own mode", () => {
  const h2h = weekGameFromRecord(rec({ mode: "pvp_async", match_mode: "blacktop", rating_change: 14 }));
  assert.deepEqual([h2h.mode, h2h.h2h, h2h.ratingChange, h2h.cpuTier], ["blacktop", true, 14, null]);
  assert.equal(weekGameFromRecord(rec({ mode: "pvp_live" })).mode, "standard");
  const blacktop = weekGameFromRecord({ ...rec({}), mode: "blacktop" });
  assert.deepEqual([blacktop.mode, blacktop.budget], ["blacktop", 15]);
});

test("the budget the game started with wins over the mode's usual budget", () => {
  assert.equal(weekGameFromRecord(rec({ start_budget: 40 })).budget, 40);
});

test("a Full GM roster is read as its starting five: the bench is left out and Start PG is a PG", () => {
  const labels = ["Start PG", "Start SG", "Start SF", "Start PF", "Start C", "6th Man", "7th Man", "8th Man", "Bench"];
  const roster = labels.map((position_assigned, i) => ({ ...savedSlot(i + 1, "PG"), position_assigned }));
  const g = weekGameFromRecord({ ...rec({ user_roster: roster }), mode: "full-gm" });
  assert.deepEqual(
    g.roster.map((p) => p.assigned),
    ["PG", "SG", "SF", "PF", "C"],
  );
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a row with no series log has no scores or standouts", () => {
  const g = weekGameFromRecord(rec({ series_log: [] }));
  assert.deepEqual([g.scores, g.topGame, g.topShare, g.topBid], [[], null, null, null]);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a row with no rosters reads as an empty team that spent nothing", () => {
  const g = weekGameFromRecord(rec({ user_roster: null, cpu_roster: null, draft_history: null }));
  assert.deepEqual([g.roster, g.spent], [[], 0]);
});

test("a rating change that isn't a number is read as none", () => {
  assert.equal(weekGameFromRecord(rec({ mode: "pvp_async", rating_change: "12" })).ratingChange, null);
});
