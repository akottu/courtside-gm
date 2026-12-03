/**
 * Action: the coins The Cut pays a GM when it ends (cutCoins,
 * src/domain/progression/coins.ts; src/server/groupGauntletServer.ts pays it,
 * the standings show it): CUT_ROUND_COINS for every round survived, and
 * CUT_WIN_COINS on top for the last one standing.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CUT_ROUND_COINS, CUT_WIN_COINS, cutCoins } from "@/domain/progression/coins";

// ── Happy path ────────────────────────────────────────────────────────────────

test("the last one standing after seven rounds gets seven rounds' coins and the winner's on top", () => {
  assert.equal(cutCoins(7, true), 7 * CUT_ROUND_COINS + CUT_WIN_COINS);
});

test("a GM who survived four rounds gets four rounds' coins", () => {
  assert.equal(cutCoins(4, false), 4 * CUT_ROUND_COINS);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a GM out in the first round gets nothing", () => {
  assert.equal(cutCoins(0, false), 0);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a negative number of rounds pays no rounds (never takes coins away)", () => {
  assert.equal(cutCoins(-3, false), 0);
  assert.equal(cutCoins(-3, true), CUT_WIN_COINS);
});
