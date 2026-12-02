/**
 * seriesWinProbability: the exact chance the user wins a best-of-7 played by
 * simulateGame (2-2-1-1-1 home court) between these two strengths.
 *
 * No invalid-input path: it takes two numbers computed by the strength code.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { withSeed } from "@/domain/rng";
import { WINS_TO_TAKE_SERIES, seriesWinProbability, simulateGame } from "@/domain/simulation/simulation";
import { seeds } from "../../helpers/draft";

/** Plays best-of-7s with simulateGame directly (no luck stretch) and counts the user's share. */
function played(user: number, cpu: number, n: number): number {
  let won = 0;
  for (const s of seeds(`swp-${user}`, n)) {
    const games = withSeed(s, () => {
      const out: boolean[] = [];
      for (
        let g = 1;
        out.filter(Boolean).length < WINS_TO_TAKE_SERIES && out.filter((w) => !w).length < WINS_TO_TAKE_SERIES;
        g++
      )
        out.push(simulateGame(user, cpu, g, "swp").userWin);
      return out;
    });
    if (games.filter(Boolean).length === WINS_TO_TAKE_SERIES) won++;
  }
  return won / n;
}

// ── Happy ────────────────────────────────────────────────────────────

test("the odds the simulation code documents: +1 wins 63%, +3 79%, +5 90%, +9 99% of series", () => {
  for (const [gap, odds] of [
    [1, 0.63],
    [3, 0.79],
    [5, 0.9],
    [9, 0.99],
  ]) {
    const p = seriesWinProbability(80 + gap, 80);
    assert.ok(Math.abs(p - odds) < 0.01, `+${gap}: ${p}`);
  }
});

test("matches what simulateGame actually plays (within 0.05 over 400 series, a 2-point edge)", () => {
  const p = seriesWinProbability(82, 80);
  const rate = played(82, 80, 400);
  assert.ok(Math.abs(rate - p) < 0.05, `played ${rate}, computed ${p}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a user 3 points weaker wins under half, but more than a 3-point favourite loses (home court is his)", () => {
  const weak = seriesWinProbability(80, 83);
  const strong = seriesWinProbability(83, 80);
  assert.ok(weak < 0.5, `${weak}`);
  assert.ok(weak > 1 - strong + 0.03, `weak ${weak}, strong ${strong}`);
});

test("equal teams: the user's four home games of seven tip it slightly to the user", () => {
  const p = seriesWinProbability(80, 80);
  assert.ok(p > 0.52 && p < 0.56, `${p}`);
});
