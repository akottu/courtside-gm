/**
 * Action: the pool files are packed into the compact data the game ships
 * (encodePools, run by scripts/data/build-pool-data.ts): each player's details
 * once, and per entry only the player, team, rating and what differs.
 *
 * Sad path: none, it's a build-time encoder and nothing is refused. Invalid
 * input: none, the input is the content files.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { decodePool, encodePools } from "@/domain/players/poolCodec";
import { madeUpEntry } from "../../helpers/coreProgression";

test("a player in two pools has his details stored once, and each plain entry is just [player, team, rating]", () => {
  const data = encodePools(["a", "b"], {
    a: [madeUpEntry("a", { playerId: 5 })],
    b: [madeUpEntry("b", { playerId: 5, team: "Nets", rating: 84 })],
  });
  assert.deepEqual(Object.keys(data.players), ["5"]);
  assert.equal(data.players["5"].name, "Test Guard");
  assert.deepEqual(data.pools.a, [[5, "Hawks", 81]]);
  assert.deepEqual(data.pools.b, [[5, "Nets", 84]]);
});

test("the pool order is kept as given", () => {
  const data = encodePools(["b", "a"], { a: [], b: [] });
  assert.deepEqual(data.order, ["b", "a"]);
});

test("only the fields that differ from the player's first-seen details are stored with an entry", () => {
  const data = encodePools(["a", "b"], {
    a: [madeUpEntry("a", { playerId: 5 })],
    b: [madeUpEntry("b", { playerId: 5, number: 99, accolades: ["MVP"] })],
  });
  assert.deepEqual(data.pools.b, [[5, "Hawks", 81, { number: 99, accolades: ["MVP"] }]]);
});

test("a field an entry lacks is listed as absent", () => {
  const { draftYear: _drop, ...noDraftYear } = madeUpEntry("b", { playerId: 5 });
  void _drop;
  const data = encodePools(["a", "b"], { a: [madeUpEntry("a", { playerId: 5 })], b: [noDraftYear as never] });
  assert.deepEqual(data.pools.b, [[5, "Hawks", 81, { absent: ["draftYear"] }]]);
});

test("an entry whose id isn't the usual one stores its id", () => {
  const data = encodePools(["a"], { a: [madeUpEntry("a", { playerId: 5, entryId: "special-card" })] });
  assert.deepEqual(data.pools.a, [[5, "Hawks", 81, { entryId: "special-card" }]]);
});

test("every pool decodes back to exactly its file", () => {
  // Player 7 is first seen without a country and has one in pool b.
  const { country: _c, ...noCountry } = madeUpEntry("a", { playerId: 7, name: "Seven" });
  void _c;
  const files = {
    a: [
      madeUpEntry("a", { playerId: 5 }),
      madeUpEntry("a", { playerId: 6, name: "Other", positions: ["C"] }),
      noCountry as never,
    ],
    b: [
      madeUpEntry("b", { playerId: 6, name: "Other", positions: ["C", "PF"], entryId: "x" }),
      madeUpEntry("b", { playerId: 5, team: "Nets", rings: 3 }),
      madeUpEntry("b", { playerId: 7, name: "Seven", country: "France" }),
    ],
  };
  const data = encodePools(["a", "b"], files);
  assert.deepEqual(decodePool(data, "a"), files.a);
  assert.deepEqual(decodePool(data, "b"), files.b);
});
