/** luckWinProbability: the better-drafted side's chance to win, from its edge and how big an edge was possible. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { luckWinProbability } from "@/domain/simulation/luck";

const SPREADS = [5, 7, 9, 12, 15, 21.6];
const near = (actual: number, expected: number, within: number, msg: string) =>
  assert.ok(Math.abs(actual - expected) < within, `${msg}: expected ${expected}, got ${actual}`);

test("a 0.5 edge wins 55% of series, whatever the spread", () => {
  for (const spread of SPREADS) near(luckWinProbability(0.5, spread), 0.55, 0.002, `spread ${spread}`);
});

test("a perfect draft (an edge as big as the spread) wins 99.9%", () => {
  for (const spread of SPREADS) near(luckWinProbability(spread, spread), 0.999, 0.0005, `spread ${spread}`);
});

test("the chance never goes down as the edge grows", () => {
  for (const spread of SPREADS) {
    let prev = 0.5;
    for (let gap = 0.25; gap <= spread; gap += 0.25) {
      const p = luckWinProbability(gap, spread);
      assert.ok(p >= prev, `spread ${spread}, gap ${gap}: ${p} < ${prev}`);
      prev = p;
    }
  }
});

test("the weaker side's chance is the stronger side's chance subtracted from 1", () => {
  for (const spread of SPREADS) {
    near(luckWinProbability(-2, spread) + luckWinProbability(2, spread), 1, 1e-9, `spread ${spread}`);
    assert.ok(luckWinProbability(-2, spread) < 0.5);
  }
});

test("no edge is a coin flip", () => {
  assert.equal(luckWinProbability(0, 9), 0.5);
});

test("a spread under 5 counts as 5, so a 2.5 edge among near-equal players isn't a perfect draft", () => {
  assert.ok(luckWinProbability(2.5, 2.5) < 0.9);
  assert.equal(luckWinProbability(2.5, 2.5), luckWinProbability(2.5, 5));
});

test("a zero or negative spread also counts as 5", () => {
  assert.equal(luckWinProbability(1, 0), luckWinProbability(1, 5));
  assert.equal(luckWinProbability(1, -12), luckWinProbability(1, 5));
});
