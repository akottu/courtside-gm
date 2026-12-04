/**
 * luckyStrengths: the strengths a series is actually played at, the gap
 * stretched (or shrunk) around its midpoint until the best-of-7 odds match
 * the luck curve. Its odds are checked in luckySeriesOdds.test.ts; this
 * checks the strengths themselves.
 *
 * No invalid-input path beyond equal strengths (tested): it takes two
 * strengths and a spread from the strength code.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { luckWinProbability } from "@/domain/simulation/luck";
import { luckyStrengths, seriesWinProbability } from "@/domain/simulation/simulation";

// ── Happy ────────────────────────────────────────────────────────────

test("the gap is stretched around the same midpoint, so scores stay centred on the real strengths", () => {
  const [u, c] = luckyStrengths(83, 80, 5);
  assert.ok(Math.abs((u + c) / 2 - 81.5) < 1e-9, `${u}, ${c}`);
  assert.ok(u - c > 3, `a small spread makes a 3-point edge count for more: ${u - c}`);
  assert.ok(Math.abs(seriesWinProbability(u, c) - luckWinProbability(3, 5)) < 0.002);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a weaker user stays weaker, by a stretched gap", () => {
  const [u, c] = luckyStrengths(80, 83, 5);
  assert.ok(u < c, `${u}, ${c}`);
  assert.ok(Math.abs((u + c) / 2 - 81.5) < 1e-9);
  assert.ok(Math.abs(seriesWinProbability(u, c) - luckWinProbability(-3, 5)) < 0.002);
});

test("a wide spread shrinks a 3-point edge", () => {
  const [u, c] = luckyStrengths(83, 80, 30);
  assert.ok(u - c < 3 && u - c > 0, `${u - c}`);
});

// ── Invalid input ────────────────────────────────────────────────────

test("equal strengths are played around the same midpoint, the user a little weaker to cancel home court", () => {
  const [u, c] = luckyStrengths(80, 80, 9);
  assert.ok(Math.abs((u + c) / 2 - 80) < 1e-9, `${u}, ${c}`);
  assert.ok(u < c && c - u < 1, `${u}, ${c}`);
  assert.ok(Math.abs(seriesWinProbability(u, c) - 0.5) < 0.002);
});
