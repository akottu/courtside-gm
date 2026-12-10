/**
 * Action: a Playoff Run against the CPUs pays when it ends (playoffRunCoins,
 * src/domain/progression/coins.ts; src/server/rewards.ts pays it for the run's
 * one saved game): 100 a round won, the title on top, a first-round exit a
 * loss's 25.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { COINS, playoffRunCoins } from "@/domain/progression/coins";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a champion (three rounds won) gets 300 for the rounds and the title on top", () => {
  assert.equal(playoffRunCoins(3, true), 3 * COINS.CPU_WIN + COINS.PLAYOFF_RUN_TITLE);
  assert.equal(playoffRunCoins(3, true), 600);
});

test("out in the final or the semis pays 100 a round won", () => {
  assert.deepEqual([playoffRunCoins(2, false), playoffRunCoins(1, false)], [200, 100]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a first-round exit pays a loss's coins, never nothing", () => {
  assert.equal(playoffRunCoins(0, false), COINS.CPU_LOSS);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("rounds that aren't a whole number from 0 (negative, NaN, fractional) count down to whole rounds", () => {
  assert.equal(playoffRunCoins(-2, false), COINS.CPU_LOSS);
  assert.equal(playoffRunCoins(Number.NaN, false), COINS.CPU_LOSS);
  assert.equal(playoffRunCoins(2.7, false), 200);
});
