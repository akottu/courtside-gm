/** getPool: a pool's players, one per real player, with the pool's own ratings, teams and countries. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPool } from "@/domain/players/pools";
import { poolEntries } from "@/domain/players/poolData";
import { withSeed } from "@/domain/rng";

test("a pool's players carry their entry's rating and country", () => {
  const [first] = poolEntries("international");
  const player = getPool("international").find((p) => p.id === first.playerId)!;
  assert.equal(player.name, first.name);
  assert.equal(player.rating, first.rating);
  assert.equal(player.country, first.country);
});

test("a player's card team comes first, ahead of his career's first team, and isn't listed twice", () => {
  // Modern Day cards put players on teams other than their first, e.g. a 76ers LeBron James.
  const card = poolEntries("modern-day").find((e) => e.teams[0] !== e.team && e.teams.includes(e.team))!;
  assert.ok(card, "the pool has a card on a team the player had later");
  const player = getPool("modern-day").find((p) => p.id === card.playerId)!;
  assert.equal(player.teams[0], card.team);
  assert.equal(new Set(player.teams).size, player.teams.length);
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
