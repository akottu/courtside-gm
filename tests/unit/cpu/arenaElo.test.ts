// The CPU arena's rating maths (src/domain/cpu/cpuArena.ts): expected (the win
// chance a rating edge means) and fitElo (ratings that explain a head-to-head
// matrix, mean pinned to 1200). Only the tuning scripts use them.
// Sad / invalid: n/a, tuning tools fed by the arena's own numbers.
// (One file for the pair: fitElo is defined by expected.)
import assert from "node:assert/strict";
import { test } from "node:test";
import { expected, fitElo } from "@/domain/cpu/cpuArena";

test("expected: no edge is 50%, a 400-point edge on the classic scale is 10 to 1, and it's symmetric", () => {
  assert.equal(expected(0, 400), 0.5);
  assert.ok(Math.abs(expected(400, 400) - 10 / 11) < 1e-12);
  assert.ok(Math.abs(expected(-150, 400) - (1 - expected(150, 400))) < 1e-12);
});

test("fitElo recovers the seven levels' ratings from a matrix built from them", () => {
  const truth = [300, 600, 900, 1200, 1500, 1800, 2100];
  const p = truth.map((a) => truth.map((b) => expected(a - b, 400)));
  const elo = fitElo(p, 400);
  elo.forEach((r, i) => assert.ok(Math.abs(r - truth[i]) <= 1, `${r} vs ${truth[i]}`));
});

test(
  "fitElo centers any size of matrix on 1200 (the tuner fits an 11-step grid)",
  { todo: "violations.md: fitElo centres on 8400/n, not 1200, unless there are 7 tiers" },
  () => {
    const truth = [900, 1100, 1300, 1500];
    const p = truth.map((a) => truth.map((b) => expected(a - b, 400)));
    const elo = fitElo(p, 400);
    elo.forEach((r, i) => assert.ok(Math.abs(r - truth[i]) <= 1, `${r} vs ${truth[i]}`));
  },
);
