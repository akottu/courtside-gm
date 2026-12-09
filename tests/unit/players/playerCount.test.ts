/** playerCount: how many different players a list holds (a player's versions share his id). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { playerCount, poolVersions } from "@/domain/players/pools";

test("two seasons of one player count once", () => {
  assert.equal(playerCount([{ id: 8 }, { id: 8 }, { id: 17 }]), 2);
});

test("a pool with two seasons of most players counts its players, not its rows", () => {
  const listed = poolVersions("one-team");
  assert.ok(playerCount(listed) < listed.length);
  assert.equal(playerCount(listed), new Set(listed.map((p) => p.name)).size);
});

test("an empty list has no players", () => {
  assert.equal(playerCount([]), 0);
});
