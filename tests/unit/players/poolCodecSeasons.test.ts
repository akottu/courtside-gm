// The compact pool data keeps each entry's season version (encodePools then
// decodePool, src/domain/players/poolCodec.ts): a pool can hold two seasons of
// one player, the same season can appear in another pool, and a player without
// a season decodes without one. The codec's general rules are in
// tests/unit/players/encodePools and decodePool.
// Sad path / invalid input: n/a, a build-time encoder over the content files.
import assert from "node:assert/strict";
import { test } from "node:test";
import { decodePool, encodePools } from "@/domain/players/poolCodec";
import type { PoolEntry } from "@/domain/types";

const KOBE = {
  playerId: 12,
  name: "Kobe Bryant",
  positions: ["SG"],
  teams: ["Lakers"],
  country: "USA",
  draftYear: 1996,
  team: "Lakers",
  era: "2000s",
};
const kobe = (entryId: string, season: number, number: number, rating: number, rings: number): PoolEntry => ({
  ...KOBE,
  entryId,
  season,
  number,
  rating,
  accolades: rings > 2 ? ["MVP"] : ["2x Champion"],
  rings,
});

// ── Happy ────────────────────────────────────────────────────────────

test("two seasons of one player in one pool decode as two versions, each with its own season and number", () => {
  const p = [kobe("kobe-bryant-lakers-2001-p", 2001, 8, 93, 2), kobe("kobe-bryant-lakers-2009-p", 2009, 24, 97, 4)];
  const data = encodePools(["p"], { p });
  assert.deepEqual(decodePool(data, "p"), p);
});

test("the same season in another pool, beside a player with no season, decodes as it was", () => {
  const p = [kobe("kobe-bryant-lakers-2009-p", 2009, 24, 97, 4)];
  const q: PoolEntry[] = [
    kobe("odd-id", 2009, 24, 96, 4),
    {
      ...KOBE,
      playerId: 90001,
      name: "Uncle Drew",
      entryId: "uncle-drew-lakers-q",
      number: 1,
      era: "2010s",
      rating: 44,
      accolades: [],
      rings: 0,
    },
  ];
  const data = encodePools(["p", "q"], { p, q });
  assert.deepEqual(decodePool(data, "q"), q);
  assert.equal(decodePool(data, "q")[1].season, undefined);
});
