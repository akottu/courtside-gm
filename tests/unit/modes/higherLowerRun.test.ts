// A Higher or Lower run's players, in order (higherLowerRun and the gap window
// it draws from, gapFor; src/domain/modes/higherLower.ts): seeded, so a day's
// run is the same for everyone; no season version twice, never the same player or
// rating twice in a row, season versions only, and the ratings get closer as the
// run goes on.
// Invalid input: n/a, every caller passes a seed and the shipped player list.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  HL_RUN_LENGTH,
  dailyRunSeed,
  endlessSeed,
  gapFor,
  higherLowerRun,
  seasonVersions,
  versionKey,
} from "@/domain/modes/higherLower";
import { madeUpPlayer } from "../../helpers/draft";

const RUN = higherLowerRun(dailyRunSeed("2026-12-03"));
const ids = (run: { id: number; season?: number }[]) => run.map(versionKey);

// ── Happy ────────────────────────────────────────────────────────────

test("a day's run is the same every time it's drawn, and the next day's is different", () => {
  assert.deepEqual(ids(higherLowerRun(dailyRunSeed("2026-12-03"))), ids(RUN));
  assert.notDeepEqual(ids(higherLowerRun(dailyRunSeed("2026-12-04"))), ids(RUN));
});

test("a run is drawn out to its full length with no season version twice", () => {
  assert.equal(RUN.length, HL_RUN_LENGTH);
  assert.equal(new Set(ids(RUN)).size, RUN.length);
});

test("no player is rated the same as the one before him, so every guess has a right answer", () => {
  for (let i = 1; i < RUN.length; i++) assert.notEqual(RUN[i].rating, RUN[i - 1].rating, `step ${i}`);
});

test("never the same player twice in a row, even in another season", () => {
  for (let i = 1; i < RUN.length; i++) assert.notEqual(RUN[i].id, RUN[i - 1].id, `step ${i}`);
});

test("every card is a season version from the list, in a full run and 300 runs' openers", () => {
  const known = new Set(seasonVersions().map(versionKey));
  assert.ok(RUN.every((p) => p.season && known.has(versionKey(p))));
  // The first card is drawn from everyone, so many short runs reach the whole list.
  for (let i = 0; i < 300; i++) {
    const [first] = higherLowerRun(endlessSeed(i / 300), undefined, 1);
    assert.ok(known.has(versionKey(first)), `${first.name} ${first.season}`);
  }
});

test("each step's gap is inside that point in the run's window", () => {
  for (const day of ["2026-12-03", "2027-01-01"]) {
    const run = higherLowerRun(dailyRunSeed(day));
    for (let i = 1; i < run.length; i++) {
      const gap = Math.abs(run[i].rating - run[i - 1].rating);
      const { min, max } = gapFor(i - 1);
      assert.ok(gap >= min && gap <= max, `${day} step ${i}: gap ${gap} outside ${min}-${max}`);
    }
  }
});

test("the window narrows as the run goes on, and the run's gaps with it", () => {
  for (let s = 1; s < 40; s++) {
    assert.ok(gapFor(s).min <= gapFor(s - 1).min && gapFor(s).max <= gapFor(s - 1).max, `streak ${s}`);
  }
  assert.ok(gapFor(0).min > gapFor(30).min && gapFor(0).max > gapFor(30).max);
  const avgGap = (from: number, to: number) =>
    RUN.slice(from + 1, to + 1).reduce((s, p, i) => s + Math.abs(p.rating - RUN[from + i].rating), 0) / (to - from);
  assert.ok(avgGap(0, 3) > avgGap(20, 40), "early gaps are wider than late ones");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("with nobody in the window, the gap widens rather than ending the run", () => {
  // Gaps of 30: far outside every window.
  const players = [40, 70, 100].map((r) => madeUpPlayer(r, ["PG"]));
  const run = higherLowerRun("hl-wide", players, 3);
  assert.equal(new Set(run.map((p) => p.id)).size, 3);
  assert.equal(run.length, 3);
});

test("a run ends early when everyone left is rated the same as the last player", () => {
  const players = [80, 80, 80].map((r) => madeUpPlayer(r, ["PG"]));
  assert.equal(higherLowerRun("hl-flat", players, 3).length, 1);
});

test("a run is never longer than the player list", () => {
  const players = [70, 75, 80, 85].map((r) => madeUpPlayer(r, ["PG"]));
  assert.equal(higherLowerRun("hl-short", players, 10).length, 4);
});
