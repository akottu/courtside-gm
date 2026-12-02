/**
 * Action: how many players a pool has (poolSize, used by the play page's pool
 * cards and PoolPicker to hide pools too small for a mode): real players,
 * counting a player with two cards once.
 *
 * Invalid input is the sad path: an unknown id has 0 players.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPool, poolSize } from "@/domain/players/pools";
import { poolEntries } from "@/domain/players/poolData";
import { withSeed } from "@/domain/rng";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a pool's size counts a player with two cards once", () => {
  const ids = poolEntries("2020s-stars").map((e) => e.playerId);
  assert.ok(new Set(ids).size < ids.length, "the pool has a player with two cards");
  assert.equal(
    withSeed("size", () => poolSize("2020s-stars")),
    new Set(ids).size,
  );
});

test("Legends' size is its merged player list", () => {
  assert.equal(poolSize("legends"), getPool("legends").length);
  assert.ok(poolSize("legends") > poolSize("hall-of-fame"));
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("an unknown or empty pool id has 0 players", () => {
  assert.equal(poolSize("no-such-pool"), 0);
  assert.equal(poolSize(""), 0);
});
