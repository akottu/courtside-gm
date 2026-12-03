import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dailyRunSeed,
  endlessSeed,
  gapFor,
  higherLowerRun,
  HL_MIN_RATING,
  isRight,
  isRunSeed,
  replayRun,
  shareLine,
  type Guess,
} from "@/domain/modes/higherLower";

const SEED = dailyRunSeed("2026-12-03");
const run = higherLowerRun(SEED);
/** The right guess at each step. */
const answers: Guess[] = run.slice(1).map((p, i) => (p.rating > run[i].rating ? "higher" : "lower"));
const wrong = (g: Guess): Guess => (g === "higher" ? "lower" : "higher");

test("Higher or Lower: a day's run is the same for everyone; another day's isn't", () => {
  assert.deepEqual(
    higherLowerRun(SEED).map((p) => p.id),
    run.map((p) => p.id),
  );
  assert.notDeepEqual(
    higherLowerRun(dailyRunSeed("2026-12-04")).map((p) => p.id),
    run.map((p) => p.id),
  );
});

test("Higher or Lower: no repeats, no ties with the player before, only real NBA players", () => {
  assert.equal(new Set(run.map((p) => p.id)).size, run.length);
  for (let i = 1; i < run.length; i++) assert.notEqual(run[i].rating, run[i - 1].rating);
  assert.ok(run.every((p) => p.rating >= HL_MIN_RATING));
});

test("Higher or Lower: the ratings get closer as the run goes on", () => {
  const gap = (from: number, to: number) =>
    run.slice(from + 1, to + 1).reduce((s, p, i) => s + Math.abs(p.rating - run[from + i].rating), 0) / (to - from);
  assert.ok(gap(0, 3) > gap(20, 40), "early gaps are wider than late ones");
  assert.ok(gapFor(0).min > gapFor(30).min && gapFor(0).max > gapFor(30).max);
});

test("Higher or Lower: a guess is right when the next player is rated on that side", () => {
  const [a, b] = run;
  assert.equal(isRight(a, b, answers[0]), true);
  assert.equal(isRight(a, b, wrong(answers[0])), false);
});

test("Higher or Lower: a replay counts the right guesses before the miss", () => {
  assert.deepEqual(replayRun(SEED, [...answers.slice(0, 7), wrong(answers[7])]), { streak: 7 });
  assert.deepEqual(replayRun(SEED, [wrong(answers[0])]), { streak: 0 });
  assert.deepEqual(replayRun(SEED, answers), { streak: run.length - 1 }, "a perfect run ends at the end");
});

test("Higher or Lower: a replay that isn't a finished run is refused", () => {
  assert.equal(replayRun(SEED, answers.slice(0, 5)), null, "still going: no miss yet");
  assert.equal(replayRun(SEED, [wrong(answers[0]), answers[1]]), null, "guesses after the miss");
  assert.equal(replayRun(SEED, [...answers, "higher"]), null, "past the end");
});

test("Higher or Lower: seeds are a day's or an endless run's, nothing else", () => {
  assert.ok(isRunSeed(SEED));
  assert.ok(isRunSeed(endlessSeed(0.5)));
  for (const s of ["hl-", "hl-2026-12", "perfect-team-2026-12-03", "hl-x-AB", "hl-x-'; drop"])
    assert.ok(!isRunSeed(s), s);
});

test("Higher or Lower: the share line shows the streak and its squares", () => {
  const line = shareLine(3, true, "2026-12-03");
  assert.ok(line.includes("Streak: 3") && line.includes("2026-12-03"));
  assert.ok(line.endsWith("🟩🟩🟩🟥"));
  assert.ok(shareLine(40, false, "2026-12-03").includes("…"), "long streaks are cut short");
});
