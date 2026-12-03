// Configuration: the pool data's versions, film pools, countries, jersey
// numbers and family groups agree with each other (src/content/pools, built by
// scripts/data/season-ratings).
import assert from "node:assert/strict";
import { test } from "node:test";
import { FAMILY_POOLS, familyPairs } from "@/domain/players/families";
import { getPoolEntries } from "@/domain/players/pools";

/** Made-up characters (film and celebrity) have ids from here up. */
const CHARACTER_IDS = 90_000;
const entry = (pool: string, name: string) => {
  const e = getPoolEntries(pool).find((x) => x.name === name);
  assert.ok(e, `${name} is in ${pool}`);
  return e;
};

test("a film pool holds only real NBA players, as they were the year the film came out", () => {
  assert.ok(getPoolEntries("uncle-drew").every((e) => e.playerId < CHARACTER_IDS));
  assert.equal(entry("uncle-drew", "Kyrie Irving").season, 2018);
});

test("the characters players played are in their own pool, all with character ids", () => {
  const characters = getPoolEntries("fictional-legends");
  assert.ok(characters.some((e) => e.name === "Uncle Drew"));
  assert.ok(characters.every((e) => e.playerId >= CHARACTER_IDS));
});

test("a Monstar plays as the player whose talent he stole: Pound is 1996 Charles Barkley", () => {
  const pound = entry("space-jam-2", "Pound");
  const barkley = entry("space-jam", "Charles Barkley");
  assert.deepEqual([pound.rating, pound.number, pound.positions], [barkley.rating, barkley.number, barkley.positions]);
});

test("a player's country is where he was born, unless he plays for another country", () => {
  assert.equal(entry("international", "Joel Embiid").country, "Cameroon");
  assert.equal(entry("international", "Tony Parker").country, "France", "born in Belgium, plays for France");
  assert.equal(entry("2k-covers", "Kyrie Irving").country, "USA", "born in Australia, plays for the US");
});

test("everyone in the International pool has a country other than the USA", () => {
  for (const e of getPoolEntries("international")) assert.ok(e.country && e.country !== "USA", e.name);
});

test("the #0 pool has no 00s", () => {
  assert.ok(getPoolEntries("jersey-0").every((e) => !e.doubleZero));
});

test("every family pool's relatives are players in that pool", () => {
  for (const pool of Array.from(FAMILY_POOLS)) {
    const ids = new Set(getPoolEntries(pool).map((e) => e.playerId));
    const missing = familyPairs(pool)
      .flat()
      .filter((id) => !ids.has(id));
    assert.deepEqual(missing, [], pool);
  }
});
