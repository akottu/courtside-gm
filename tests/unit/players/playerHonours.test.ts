import { test } from "node:test";
import assert from "node:assert/strict";
import { playerHonours } from "@/domain/players/poolData";

test("a season version gets that season's honours and his career so far", () => {
  const h = playerHonours(3, 1971);
  assert.ok(h);
  assert.ok(h.seasonAccolades?.includes("Finals MVP"));
  assert.ok(h.accolades.includes("Champion"));
});

test("a player without a season gets his career honours", () => {
  const h = playerHonours(90001);
  assert.ok(h);
  assert.ok(h.accolades.includes("Space Jam"));
  assert.equal(h.seasonAccolades, undefined);
});

test("a season no pool has falls back to the player himself", () => {
  assert.deepEqual(playerHonours(90001, 1999), playerHonours(90001));
});

test("an id no pool has gets nothing", () => {
  assert.equal(playerHonours(987654321), null);
  assert.equal(playerHonours(Number.NaN), null);
});
