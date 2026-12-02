/** poolPage: one public pool page by id (/pools/[id]). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { poolPage } from "@/domain/players/poolPages";
import { getPool } from "@/domain/players/pools";
import { DEFAULT_POOL } from "@/domain/types";

test("a real-NBA pool's page has its id and all its players", () => {
  const page = poolPage(DEFAULT_POOL);
  assert.equal(page?.id, DEFAULT_POOL);
  assert.equal(page?.players.length, getPool(DEFAULT_POOL).length);
});

test("a movie pool has no page", () => {
  const movie = POOL_GROUPS.find((g) => g.label === "Movies")!.pools[0];
  assert.equal(poolPage(movie), null);
});

test("an unknown or empty id has no page", () => {
  assert.equal(poolPage("no-such-pool"), null);
  assert.equal(poolPage(""), null);
});
