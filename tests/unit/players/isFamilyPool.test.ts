/**
 * Action: whether a pool is drafted in family pairs (isFamilyPool,
 * src/domain/players/families.ts). /draft sends a family pool to Package Deal,
 * and Package Deal then pairs relatives only (drawPairs).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isFamilyPool } from "@/domain/players/families";
import { drawPairs } from "@/domain/modes/packageDeal";
import { getPoolEntries } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

// ── Happy path ────────────────────────────────────────────────────────────────

test("the brothers pool and the fathers-and-sons pool are family pools", () => {
  assert.equal(isFamilyPool("nba-brothers"), true);
  assert.equal(isFamilyPool("nba-dads-and-sons"), true);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a pool with relatives in it that isn't a family pool is drafted at random, not in family pairs", () => {
  // Modern Day has both Ausar and Amen Thompson, but it's an ordinary pool.
  const names = new Set(getPoolEntries("modern-day").map((e) => e.name));
  assert.ok(names.has("Amen Thompson") && names.has("Ausar Thompson"), "fixture: both twins are in Modern Day");

  assert.equal(isFamilyPool("modern-day"), false);
  const pairs = withSeed("family-sad", () => drawPairs("modern-day"));
  const sameSurname = pairs.filter((p) => p.players[0].name.split(" ").pop() === p.players[1].name.split(" ").pop());
  assert.ok(sameSurname.length < pairs.length, "an ordinary pool's pairs aren't all relatives");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown, empty, padded or wrongly cased pool id is not a family pool", () => {
  for (const id of ["no-such-pool", "", " nba-brothers", "NBA-Brothers", "nba-brothers "]) {
    assert.equal(isFamilyPool(id), false, JSON.stringify(id));
  }
});
