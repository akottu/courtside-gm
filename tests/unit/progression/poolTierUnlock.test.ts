// Whether a pool is open to buy (isPoolTierUnlocked): its win count reached, or its roster condition
// earned, or it needs neither. The pool picker and /api/purchase use this before taking coins.
import { test } from "node:test";
import assert from "node:assert/strict";
import { POOL_CONDITIONS, isPoolTierUnlocked } from "@/domain/progression/poolUnlocks";
import { DEFAULT_POOL } from "@/domain/types";

const winCountPools = POOL_CONDITIONS.filter((c) => c.winsRequired !== undefined);
const rosterPools = POOL_CONDITIONS.filter((c) => c.checkWin !== undefined);
const coinOnlyPools = POOL_CONDITIONS.filter((c) => !c.winsRequired && !c.checkWin && c.cost > 0);
const MANY_WINS = 1_000_000;

// ── Happy ────────────────────────────────────────────────────────────

test("the default pool is open with no wins", () => {
  assert.equal(isPoolTierUnlocked(DEFAULT_POOL, 0), true);
});

test("a win-count pool opens at exactly its required wins and stays open above", () => {
  assert.ok(winCountPools.length > 0);
  for (const c of winCountPools) {
    assert.equal(isPoolTierUnlocked(c.poolId, c.winsRequired!), true, `${c.poolId} at ${c.winsRequired} wins`);
    assert.equal(isPoolTierUnlocked(c.poolId, c.winsRequired! + 1), true, `${c.poolId} above`);
  }
});

test("a coin-only pool is open with no wins", () => {
  assert.ok(coinOnlyPools.length > 0);
  for (const c of coinOnlyPools) assert.equal(isPoolTierUnlocked(c.poolId, 0), true, c.poolId);
});

test("a roster-condition pool is open once its condition is earned, with no wins", () => {
  assert.ok(rosterPools.length > 0);
  for (const c of rosterPools) assert.equal(isPoolTierUnlocked(c.poolId, 0, [c.poolId]), true, c.poolId);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a win-count pool is locked one win short of its requirement", () => {
  for (const c of winCountPools) {
    assert.equal(isPoolTierUnlocked(c.poolId, c.winsRequired! - 1), false, `${c.poolId} at ${c.winsRequired! - 1}`);
  }
});

test("a roster-condition pool stays locked without its condition, however many games were won", () => {
  for (const c of rosterPools) assert.equal(isPoolTierUnlocked(c.poolId, MANY_WINS, []), false, c.poolId);
});

test("earning one pool's roster condition does not open a different roster-condition pool", () => {
  assert.equal(isPoolTierUnlocked("left-handed", 0, ["lakers-legends"]), false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a pool outside the unlock system (a daily theme, an unknown id) is open to everyone", () => {
  assert.equal(isPoolTierUnlocked("not-in-the-unlock-system", 0), true);
});

test("a win count that isn't a real number (NaN, negative) leaves win-count pools locked", () => {
  for (const c of winCountPools) {
    assert.equal(isPoolTierUnlocked(c.poolId, Number.NaN), false, `${c.poolId} NaN`);
    assert.equal(isPoolTierUnlocked(c.poolId, -1), false, `${c.poolId} -1`);
  }
});
