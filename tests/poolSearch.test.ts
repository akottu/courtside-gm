import assert from "node:assert/strict";
import { test } from "node:test";
import { poolHasPlayer } from "@/domain/players/pools";

test("Pool search: finds the pools a player is in, by any part of his name, in any case", () => {
  assert.ok(poolHasPlayer("thunder-legends", "Kevin Durant"));
  assert.ok(poolHasPlayer("thunder-legends", "payton"), "a SuperSonic is a Thunder legend");
  assert.ok(poolHasPlayer("legends", "  JORDAN "), "the Legends pool searches the pools it's made of");
});

test("Pool search: a player not in the pool doesn't match it", () => {
  assert.equal(poolHasPlayer("raptors-legends", "Kareem"), false);
});

test("Pool search: under 3 letters matches no players, so short searches stay about pool names", () => {
  assert.equal(poolHasPlayer("thunder-legends", "ke"), false);
});
