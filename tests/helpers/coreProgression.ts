/**
 * Starting-state builders for the players / progression / site game-rule
 * tests: hand-made pool entries (for the pool codec) and real players picked
 * by a rule from src/content/players.json.
 */
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import type { Player, PoolEntry } from "@/domain/types";

const PLAYERS = playersData as Player[];

/**
 * A pool entry made up for the test (not real content): a guard on the
 * Hawks in pool `pool`, with the entry id the generator would give it.
 */
export function madeUpEntry(pool: string, over: Partial<PoolEntry> = {}): PoolEntry {
  const base: PoolEntry = {
    entryId: "",
    playerId: 900_001,
    name: "Test Guard",
    number: 7,
    positions: ["PG", "SG"],
    era: "2010s",
    team: "Hawks",
    teams: ["Hawks", "Nets"],
    rating: 81,
    accolades: ["All-Star"],
    country: "USA",
    rings: 0,
    draftYear: 2012,
    ...over,
  };
  if (!over.entryId) base.entryId = `${slugOf(base.name)}-${slugOf(base.team)}-${pool}`;
  return base;
}

const slugOf = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The first real player matching `pred`, failing loudly if the content has none. */
export function realPlayer(pred: (p: Player) => boolean, what: string): Player {
  const p = PLAYERS.find(pred);
  assert.ok(p, `players.json has no ${what}`);
  return p;
}
