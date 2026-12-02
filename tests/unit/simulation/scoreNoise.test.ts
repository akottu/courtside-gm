/**
 * scoreNoise: one team's score swing for one game, normal(0, SCORE_SD) from a
 * named stream, capped at ±3.5σ.
 *
 * No invalid-input path: it takes a stream name, and any string names a stream.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { withSeed } from "@/domain/rng";
import { SCORE_SD, scoreNoise } from "@/domain/simulation/simulation";

const draws = (seed: string, n: number) => withSeed(seed, () => Array.from({ length: n }, () => scoreNoise("noise")));

// ── Happy ────────────────────────────────────────────────────────────

test("swings centre on 0 with a standard deviation of SCORE_SD, most within one σ", () => {
  const xs = draws("sn-shape", 4000);
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  const withinOne = xs.filter((x) => Math.abs(x) <= SCORE_SD).length / xs.length;
  assert.ok(Math.abs(mean) < 0.25, `mean ${mean}`);
  assert.ok(Math.abs(sd - SCORE_SD) < 0.2, `sd ${sd}`);
  assert.ok(Math.abs(withinOne - 0.683) < 0.03, `within one sd: ${withinOne}`);
});

test("the same seed and stream give the same swings", () => {
  assert.deepEqual(draws("sn-same", 5), draws("sn-same", 5));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a freak draw is capped at exactly 3.5σ either way", () => {
  const xs = draws("sn-cap", 40_000);
  const cap = 3.5 * SCORE_SD;
  assert.ok(
    xs.every((x) => Math.abs(x) <= cap),
    `largest ${Math.max(...xs.map(Math.abs))}`,
  );
  assert.ok(
    xs.some((x) => x === cap),
    "some draw hits the top cap",
  );
  assert.ok(
    xs.some((x) => x === -cap),
    "some draw hits the bottom cap",
  );
});
