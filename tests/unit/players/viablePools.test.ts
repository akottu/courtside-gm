/** viablePools: every pool with at least a given number of players (for modes that pick a pool for you). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { allPoolIds, getPool } from "@/domain/players/pools";
import { viablePools } from "@/domain/players/randomPool";

test("by default, exactly the pools with ten or more players are viable", () => {
  const expected = allPoolIds().filter((id) => getPool(id).length >= 10);
  assert.deepEqual(viablePools(), expected);
});

test("a bigger minimum (Full GM's 26) leaves out smaller pools", () => {
  const big = viablePools(26);
  assert.ok(big.length > 0 && big.length < viablePools().length);
  for (const id of big) assert.ok(getPool(id).length >= 26, id);
});

test("after asking for a bigger minimum, the default still gives every pool with ten or more players", () => {
  viablePools(26);
  assert.deepEqual(
    viablePools(),
    allPoolIds().filter((id) => getPool(id).length >= 10),
  );
});

test("a minimum no pool reaches gives no pools", () => {
  assert.deepEqual(viablePools(100_000), []);
});

test("a minimum of zero or less makes every pool viable", () => {
  assert.deepEqual(viablePools(0), allPoolIds());
  assert.deepEqual(viablePools(-1), allPoolIds());
});
