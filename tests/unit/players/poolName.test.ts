/** poolName: the display name for any pool id. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { poolName } from "@/domain/players/pools";

test("Legends is called Legends", () => {
  assert.equal(poolName("legends"), "Legends");
});

test("an unnamed id is title-cased, with abbreviations upper-case and small words lower-case", () => {
  assert.equal(poolName("best-of-the-nba-mvps"), "Best of the NBA MVPS");
  assert.equal(poolName("the-2k-gang"), "The 2K Gang");
});

test("a one-letter id becomes one capital letter", () => {
  assert.equal(poolName("x"), "X");
});

test("an empty id gives an empty name", () => {
  assert.equal(poolName(""), "");
});
