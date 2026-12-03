// The pairs of relatives in a family pool (familyPairs, src/domain/players/families.ts):
// every pair within each family group (three brothers make three pairs).
import assert from "node:assert/strict";
import { test } from "node:test";
import { familyPairs } from "@/domain/players/families";
import { getPoolEntries } from "@/domain/players/pools";

const idOf = (pool: string, name: string) => {
  const e = getPoolEntries(pool).find((x) => x.name === name);
  assert.ok(e, `fixture: ${name} is in ${pool}`);
  return e.playerId;
};
const has = (pairs: [number, number][], a: number, b: number) =>
  pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

// ── Happy ────────────────────────────────────────────────────────────

test("Dell Curry pairs with Stephen and with Seth", () => {
  const pairs = familyPairs("nba-dads-and-sons");
  const dell = idOf("nba-dads-and-sons", "Dell Curry");
  assert.ok(has(pairs, dell, idOf("nba-dads-and-sons", "Stephen Curry")));
  assert.ok(has(pairs, dell, idOf("nba-dads-and-sons", "Seth Curry")));
});

test("three brothers make three pairs, each brother with each other", () => {
  const pairs = familyPairs("nba-brothers");
  const [a, b, c] = ["Giannis Antetokounmpo", "Thanasis Antetokounmpo", "Kostas Antetokounmpo"].map((n) =>
    idOf("nba-brothers", n),
  );
  assert.ok(has(pairs, a, b) && has(pairs, a, c) && has(pairs, b, c));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("two players who aren't family are no pair", () => {
  const pairs = familyPairs("nba-dads-and-sons");
  const steph = idOf("nba-dads-and-sons", "Stephen Curry");
  const lebron = idOf("nba-dads-and-sons", "LeBron James");
  assert.ok(!has(pairs, steph, lebron));
});

// ── Invalid input ────────────────────────────────────────────────────

test("a pool that isn't a family pool has no pairs", () => {
  assert.deepEqual(familyPairs("modern-day"), []);
  assert.deepEqual(familyPairs("no-such-pool"), []);
});
