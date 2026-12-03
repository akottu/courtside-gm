// Replaying a finished Higher or Lower run to score it on the server
// (replayRun, src/domain/modes/higherLower.ts; src/server/higherLower.ts
// records the streak): the streak is the right guesses before the first wrong
// one, and anything that isn't a finished run is refused.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyRunSeed, higherLowerRun, replayRun, type Guess } from "@/domain/modes/higherLower";

const SEED = dailyRunSeed("2026-12-03");
const RUN = higherLowerRun(SEED);
/** The right guess at each step. */
const ANSWERS: Guess[] = RUN.slice(1).map((p, i) => (p.rating > RUN[i].rating ? "higher" : "lower"));
const wrong = (g: Guess): Guess => (g === "higher" ? "lower" : "higher");

// ── Happy ────────────────────────────────────────────────────────────

test("seven right guesses then a miss is a streak of 7", () => {
  assert.deepEqual(replayRun(SEED, [...ANSWERS.slice(0, 7), wrong(ANSWERS[7])]), { streak: 7 });
});

test("a miss on the first guess is a streak of 0", () => {
  assert.deepEqual(replayRun(SEED, [wrong(ANSWERS[0])]), { streak: 0 });
});

test("every guess right to the end of the run is a perfect run", () => {
  assert.deepEqual(replayRun(SEED, ANSWERS), { streak: RUN.length - 1 });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a run still going (all right, no miss, not at the end) is refused", () => {
  assert.equal(replayRun(SEED, ANSWERS.slice(0, 5)), null);
});

test("guesses that go on after the miss are refused", () => {
  assert.equal(replayRun(SEED, [wrong(ANSWERS[0]), ANSWERS[1]]), null);
});

test("another day's guesses scored against this day's run don't count as that day's streak", () => {
  const other = dailyRunSeed("2026-12-04");
  const r = replayRun(other, [...ANSWERS.slice(0, 7), wrong(ANSWERS[7])]);
  assert.notDeepEqual(r, { streak: 7 });
});

// ── Invalid input ────────────────────────────────────────────────────

test("a guess past the end of the run is refused", () => {
  assert.equal(replayRun(SEED, [...ANSWERS, "higher"]), null);
});

test("no guesses at all is not a finished run", () => {
  assert.equal(replayRun(SEED, []), null);
});
