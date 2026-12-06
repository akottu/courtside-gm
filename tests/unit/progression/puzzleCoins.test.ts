/**
 * Action: what the first try at a day's puzzle pays (puzzleCoins,
 * src/domain/progression/coins): a win's coins for beating it, a loss's for
 * trying, a draw's between.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { COINS, puzzleCoins } from "@/domain/progression/coins";

// ── Happy ────────────────────────────────────────────────────────────

test("a win pays a game win's coins, a loss a game loss's", () => {
  assert.equal(puzzleCoins(1), COINS.CPU_WIN);
  assert.equal(puzzleCoins(0), COINS.CPU_LOSS);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a draw pays between a loss and a win", () => {
  assert.ok(puzzleCoins(0.5) > puzzleCoins(0) && puzzleCoins(0.5) < puzzleCoins(1));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("every result pays something: trying is never worth nothing", () => {
  for (const r of [1, 0.5, 0] as const) assert.ok(puzzleCoins(r) > 0);
});
