// Configuration: the group-size limit agrees with the pool data. Every game
// type offered for groups has enough players for the largest group (5 each).
import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUP_MAX, maxGroupSize, ONLINE_GROUP_SIZE } from "@/domain/pvp/groupDraft";
import { CATEGORIES } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import { ROSTER_SIZE } from "@/domain/types";

test("every game type's pool holds a full group of GROUP_MAX GMs, five players each", () => {
  const short = CATEGORIES.filter((c) => getPool(c.id).length < GROUP_MAX * ROSTER_SIZE).map((c) => c.id);

  assert.deepEqual(short, []);
  for (const c of CATEGORIES) assert.equal(maxGroupSize(c.id), GROUP_MAX, c.id);
});

test("online group lobbies fill to a size every game type can host", () => {
  assert.ok(ONLINE_GROUP_SIZE <= Math.min(...CATEGORIES.map((c) => maxGroupSize(c.id))));
});
