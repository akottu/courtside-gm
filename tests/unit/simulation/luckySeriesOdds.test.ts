/**
 * luckySeriesOdds: the series a game actually plays (stretched strengths) wins as often as the luck curve says.
 * An invalid spread (zero, negative, under 5) is covered in luckWinProbability.test.ts: this only passes it through.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { luckWinProbability } from "@/domain/simulation/luck";
import { luckySeriesOdds } from "@/domain/simulation/simulation";

test("the stronger user's series odds match the luck curve's target", () => {
  for (const [u, c, s] of [
    [82, 80, 9],
    [85.5, 85, 12],
  ]) {
    const odds = luckySeriesOdds(u, c, s);
    assert.ok(Math.abs(odds - luckWinProbability(u - c, s)) < 0.002, `${u} v ${c}: ${odds}`);
  }
});

test("the weaker user's series odds match the luck curve's target too", () => {
  const odds = luckySeriesOdds(80, 83, 7);
  assert.ok(odds < 0.5);
  assert.ok(Math.abs(odds - luckWinProbability(-3, 7)) < 0.002, `${odds}`);
});

test("equal strengths play an even series", () => {
  assert.ok(Math.abs(luckySeriesOdds(80, 80, 9) - 0.5) < 0.002, `${luckySeriesOdds(80, 80, 9)}`);
});

test("a user stronger by 0.2 wins as often as the luck curve says", () => {
  const odds = luckySeriesOdds(80.2, 80, 9);
  assert.ok(Math.abs(odds - luckWinProbability(0.2, 9)) < 0.002, `${odds} vs ${luckWinProbability(0.2, 9)}`);
});

test("a user weaker by 0.001 is not the favourite", () => {
  const odds = luckySeriesOdds(79.999, 80, 9);
  assert.ok(odds < 0.5 && Math.abs(odds - luckWinProbability(-0.001, 9)) < 0.002, `${odds}`);
});
