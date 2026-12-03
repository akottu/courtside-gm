/** getPool: a pool's players, one per real player, with the pool's own ratings, teams and countries. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPool } from "@/domain/players/pools";
import { poolEntries } from "@/domain/players/poolData";
import { withSeed } from "@/domain/rng";

/** A pool's entries whose player has no other version in that pool (so getPool must use exactly that entry). */
const singleVersion = (poolId: string) => {
  const entries = poolEntries(poolId);
  return entries.filter((e) => entries.filter((o) => o.playerId === e.playerId).length === 1);
};

test("a pool's players carry their entry's rating, country and season", () => {
  const entries = singleVersion("international");
  assert.ok(entries.length > 0, "the pool has a player with one version");
  const players = getPool("international");
  for (const e of entries) {
    const player = players.find((p) => p.id === e.playerId)!;
    assert.equal(player.name, e.name);
    assert.equal(player.rating, e.rating, e.name);
    assert.equal(player.country, e.country, e.name);
    assert.equal(player.season, e.season, e.name);
  }
});

test("a player's teams start with his card's team, and no team is listed twice", () => {
  // Every card today already lists its own team first; getPool must keep it there and not add it again.
  const entries = singleVersion("modern-day");
  const players = getPool("modern-day");
  for (const e of entries) {
    const player = players.find((p) => p.id === e.playerId)!;
    assert.equal(player.teams[0], e.team, e.name);
    assert.equal(new Set(player.teams).size, player.teams.length, e.name);
    assert.deepEqual(new Set(player.teams), new Set([e.team, ...e.teams]), e.name);
  }
});

test("a player with two versions in a pool (Thunder KD and Warriors KD) appears once", () => {
  const entries = poolEntries("2020s-stars");
  const ids = entries.map((e) => e.playerId);
  assert.ok(new Set(ids).size < ids.length, "the pool really has a repeated player");
  const players = getPool("2020s-stars");
  assert.equal(players.length, new Set(ids).size);
  assert.equal(new Set(players.map((p) => p.id)).size, players.length);
});

test("which version of a repeated player is used follows the seed", () => {
  const a = withSeed("versions", () => getPool("2020s-stars"));
  const b = withSeed("versions", () => getPool("2020s-stars"));
  assert.deepEqual(a, b);
});

const LEGENDS_POOLS = ["hall-of-fame", "all-stars", "champions", "nba-75", "international", "retired-jerseys"];

test("Legends is exactly the players of the six legends pools, with no player twice", () => {
  const legends = getPool("legends");
  const ids = new Set(legends.map((p) => p.id));
  assert.equal(ids.size, legends.length);
  const fromSix = new Set(LEGENDS_POOLS.flatMap((id) => poolEntries(id).map((e) => e.playerId)));
  for (const id of LEGENDS_POOLS) {
    assert.ok(
      poolEntries(id).every((e) => ids.has(e.playerId)),
      `${id} players are all Legends`,
    );
  }
  assert.ok(
    legends.every((p) => fromSix.has(p.id)),
    "no Legend comes from another pool",
  );
});

test("an unknown pool id has no players", () => {
  assert.deepEqual(getPool("no-such-pool"), []);
  assert.deepEqual(getPool(""), []);
});

test(
  "a name every object has (toString, constructor) is an unknown pool with no players",
  { todo: "violations.md: Object built-in names pass as ids" },
  () => {
    assert.deepEqual(getPool("toString"), []);
    assert.deepEqual(getPool("constructor"), []);
  },
);
