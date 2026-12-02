// Whether a player may play a pool (isPoolUnlocked): its tier is open and it's bought, or it's free.
// The pool picker, the draft page and the server's pool check use this.
import { test } from "node:test";
import assert from "node:assert/strict";
import { POOL_CONDITIONS, isPoolUnlocked } from "@/domain/progression/poolUnlocks";
import { DEFAULT_POOL } from "@/domain/types";

const winCountPools = POOL_CONDITIONS.filter((c) => c.winsRequired !== undefined);
const rosterPools = POOL_CONDITIONS.filter((c) => c.checkWin !== undefined);
const coinOnlyPools = POOL_CONDITIONS.filter((c) => !c.winsRequired && !c.checkWin && c.cost > 0);
const MANY_WINS = 1_000_000;

// ── Happy ────────────────────────────────────────────────────────────

test("a brand-new player (no wins, nothing bought or earned) can play only the default pool", () => {
  const playable = POOL_CONDITIONS.filter((c) => isPoolUnlocked(c.poolId, 0, [], [])).map((c) => c.poolId);
  assert.deepEqual(playable, [DEFAULT_POOL]);
});

test("a win-count pool is playable once its wins are reached and it is bought", () => {
  for (const c of winCountPools)
    assert.equal(isPoolUnlocked(c.poolId, c.winsRequired!, [c.poolId], []), true, c.poolId);
});

test("a coin-only pool is playable once bought, with no wins", () => {
  for (const c of coinOnlyPools) assert.equal(isPoolUnlocked(c.poolId, 0, [c.poolId], []), true, c.poolId);
});

test("a roster-condition pool is playable once earned and bought", () => {
  for (const c of rosterPools) assert.equal(isPoolUnlocked(c.poolId, 0, [c.poolId], [c.poolId]), true, c.poolId);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a win-count pool with its wins reached is not playable until bought", () => {
  assert.ok(winCountPools.length > 0);
  for (const c of winCountPools) assert.equal(isPoolUnlocked(c.poolId, c.winsRequired!, [], []), false, c.poolId);
});

test("a coin-only pool is not playable until bought", () => {
  assert.ok(coinOnlyPools.length > 0);
  for (const c of coinOnlyPools) assert.equal(isPoolUnlocked(c.poolId, 0, [], []), false, c.poolId);
});

test("a roster-condition pool that is earned but not bought is not playable", () => {
  assert.ok(rosterPools.length > 0);
  for (const c of rosterPools) assert.equal(isPoolUnlocked(c.poolId, 0, [], [c.poolId]), false, c.poolId);
});

test("a bought win-count pool is not playable one win short of its tier", () => {
  for (const c of winCountPools) {
    assert.equal(isPoolUnlocked(c.poolId, c.winsRequired! - 1, [c.poolId], []), false, c.poolId);
  }
});

test("a bought roster-condition pool is not playable until its condition is earned, however many wins", () => {
  for (const c of rosterPools) assert.equal(isPoolUnlocked(c.poolId, MANY_WINS, [c.poolId], []), false, c.poolId);
});

test("buying one pool does not make a different pool playable", () => {
  const [a, b] = winCountPools;
  assert.equal(isPoolUnlocked(b.poolId, MANY_WINS, [a.poolId], []), false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a pool outside the unlock system (a daily theme, an unknown id) is playable by everyone", () => {
  assert.equal(isPoolUnlocked("not-in-the-unlock-system", 0, [], []), true);
});

test("ids in the bought list that aren't pools do not make any pool playable", () => {
  const junk = ["", "*", "not-a-pool", `${coinOnlyPools[0].poolId} `];
  for (const c of POOL_CONDITIONS.filter((x) => x.cost > 0)) {
    assert.equal(isPoolUnlocked(c.poolId, MANY_WINS, junk, junk), false, c.poolId);
  }
});
