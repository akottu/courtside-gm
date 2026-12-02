// A pool file's entry as a draft player: poolEntryToPlayer (src/domain/types.ts).
// The pool's own team is the jersey team (first), the rest follow once each.
// Invalid input: n/a, entries come from the generated pool data.
import assert from "node:assert/strict";
import { test } from "node:test";
import { poolEntryToPlayer, type PoolEntry } from "@/domain/types";

const entry = (over: Partial<PoolEntry> = {}): PoolEntry => ({
  entryId: "e1",
  playerId: 77,
  name: "Test Player",
  number: 23,
  positions: ["SF", "PF"],
  era: "2010s",
  team: "Heat",
  teams: ["Cavaliers", "Heat", "Lakers"],
  rating: 94,
  accolades: ["MVP"],
  country: "USA",
  rings: 4,
  draftYear: 2003,
  ...over,
});

test("the entry becomes a player: same id, name, number, positions, era, rating, accolades and country", () => {
  const p = poolEntryToPlayer(entry());
  assert.deepEqual(p, {
    id: 77,
    name: "Test Player",
    number: 23,
    positions: ["SF", "PF"],
    era: "2010s",
    teams: ["Heat", "Cavaliers", "Lakers"],
    rating: 94,
    accolades: ["MVP"],
    categories: [],
    country: "USA",
  });
});

test("the pool's team comes first and isn't listed twice", () => {
  assert.deepEqual(poolEntryToPlayer(entry({ team: "Lakers" })).teams, ["Lakers", "Cavaliers", "Heat"]);
});

test("a pool team missing from his team list is still put first", () => {
  assert.deepEqual(poolEntryToPlayer(entry({ team: "Knicks", teams: ["Heat"] })).teams, ["Knicks", "Heat"]);
});
