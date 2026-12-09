/** poolPage: one public pool page by id (/pools/[id]). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { poolPage } from "@/domain/players/poolPages";
import { getPool } from "@/domain/players/pools";
import { poolEntries } from "@/domain/players/poolData";
import { DEFAULT_POOL } from "@/domain/types";
import { MOVIE_POOLS } from "../../helpers/players";

test("a real-NBA pool's page has its id and all its players", () => {
  const page = poolPage(DEFAULT_POOL);
  assert.equal(page?.id, DEFAULT_POOL);
  assert.equal(page?.players.length, getPool(DEFAULT_POOL).length);
  assert.equal(page?.playerCount, getPool(DEFAULT_POOL).length);
});

test("a pool with two seasons of a player lists every season, and counts the player once", () => {
  const page = poolPage("one-team");
  assert.equal(page?.players.length, poolEntries("one-team").length);
  assert.equal(page?.playerCount, getPool("one-team").length);
  assert.ok(page!.playerCount < page!.players.length);
});

test("a movie pool has no page", () => {
  assert.equal(poolPage(MOVIE_POOLS[0]), null);
});

test("an unknown or empty id has no page", () => {
  assert.equal(poolPage("no-such-pool"), null);
  assert.equal(poolPage(""), null);
});
