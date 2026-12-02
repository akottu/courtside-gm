import assert from "node:assert/strict";
import { test } from "node:test";
import { luckWinProbability } from "@/domain/simulation/luck";
import { luckySeriesOdds } from "@/domain/simulation/simulation";
import { runAgainstOneLevel } from "@/domain/cpu/cpuRating";
import { expectedScore, kFor, ratingChange, PROVISIONAL_GAMES } from "@/domain/pvp/rating";

test("Luck: a 0.5 edge wins 55% and a perfect draft 99.9%, whatever the spread", () => {
  for (const spread of [5, 7, 9, 12, 15, 21.6]) {
    assert.ok(Math.abs(luckWinProbability(0.5, spread) - 0.55) < 0.002, `0.5 at spread ${spread}`);
    assert.ok(Math.abs(luckWinProbability(spread, spread) - 0.999) < 0.0005, `perfect at spread ${spread}`);
    assert.ok(Math.abs(luckWinProbability(-2, spread) + luckWinProbability(2, spread) - 1) < 1e-9, "symmetric");
    let prev = 0.5;
    for (let g = 0.25; g <= spread; g += 0.25) {
      const p = luckWinProbability(g, spread);
      assert.ok(p >= prev, "never goes down as the edge grows");
      prev = p;
    }
  }
  // A tiny spread counts as 5: a 2.5 edge there isn't a perfect draft.
  assert.ok(luckWinProbability(2.5, 2.5) < 0.9);
});

test("Luck: the played series matches the target chance", () => {
  for (const [u, c, s] of [
    [82, 80, 9],
    [80, 83, 7],
    [85.5, 85, 12],
  ]) {
    assert.ok(Math.abs(luckySeriesOdds(u, c, s) - luckWinProbability(u - c, s)) < 0.002);
  }
});

test("Rating scale: 300 points is 64%, K doubles for a new player's first games", () => {
  assert.ok(Math.abs(expectedScore(300) - 0.64) < 0.005);
  assert.ok(Math.abs(expectedScore(1800) - 0.97) < 0.005);
  assert.equal(ratingChange(1000, 1000, true), 32);
  assert.equal(kFor(0), 128);
  assert.equal(kFor(PROVISIONAL_GAMES), 64);
  // A Legend at 2100 loses a lot to a 1000 player and gains little beating one.
  const lose = ratingChange(2100, 1000, false, 16);
  const win = ratingChange(2100, 1000, true, 16);
  assert.ok(lose <= -13 && win <= 2, `${lose} / ${win}`);
});

test("An AI GM's Playoff Run is rated series by series, like a person's", () => {
  // Out in the semifinals: won one, lost one.
  assert.deepEqual(runAgainstOneLevel("1-1", false, "all-star"), [
    { tier: "all-star", won: true },
    { tier: "all-star", won: false },
  ]);
  // Champion: three series won, none lost.
  assert.deepEqual(
    runAgainstOneLevel("3-0", true, "pro").map((r) => r.won),
    [true, true, true],
  );
  // Out in the first round.
  assert.deepEqual(runAgainstOneLevel("0-1", false, "rookie"), [{ tier: "rookie", won: false }]);
});
