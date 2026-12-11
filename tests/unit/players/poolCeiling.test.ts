/**
 * A pool's ceiling (src/domain/players/poolCeiling): the average of its best
 * three or five different players, each at his best version, and the built
 * table's lookup.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ceilingOf, poolCeiling } from "@/domain/players/poolCeiling";

const e = (playerId: number, rating: number) => ({ playerId, rating });

// ── Happy ────────────────────────────────────────────────────────────

test("the ceiling averages the best five players' ratings, to one decimal", () => {
  const entries = [e(1, 99), e(2, 97), e(3, 96), e(4, 94), e(5, 93), e(6, 80)];
  assert.equal(poolCeiling(entries, 5), 95.8);
  assert.equal(poolCeiling(entries, 3), 97.3);
});

test("a player in the pool twice counts once, at his best version", () => {
  const entries = [e(1, 90), e(1, 99), e(2, 95), e(2, 70), e(3, 91)];
  assert.equal(poolCeiling(entries, 3), Math.round(((99 + 95 + 91) / 3) * 10) / 10);
});

test("the built table has a pool's ceilings: its top 3 at least as high as its top 5", () => {
  const three = ceilingOf("hall-of-fame", 3)!;
  const five = ceilingOf("hall-of-fame", 5)!;
  assert.ok(five > 0 && three >= five, `${three} / ${five}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a pool with fewer players than the starters averages the ones it has", () => {
  assert.equal(poolCeiling([e(1, 90), e(2, 80)], 5), 85);
});

test("a pool that no longer exists has no ceiling", () => {
  assert.equal(ceilingOf("no-such-pool", 5), null);
  assert.equal(ceilingOf(null, 3), null);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an empty pool's ceiling is 0", () => {
  assert.equal(poolCeiling([], 5), 0);
});
