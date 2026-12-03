// Configuration: the group-size limit agrees with the pool data. Every game
// type offered for groups has enough players for the largest group (5 each).
import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUP_MAX, ONLINE_GROUP_SIZE } from "@/domain/pvp/groupDraft";
import { CATEGORIES } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import { ROSTER_SIZE } from "@/domain/types";

test("every game type's pool holds a full group of GROUP_MAX GMs, five players each", () => {
  const short = CATEGORIES.filter((c) => getPool(c.id).length < GROUP_MAX * ROSTER_SIZE).map((c) => c.id);

  assert.deepEqual(short, []);
});

test("online group lobbies fill to no more than the largest group", () => {
  assert.ok(ONLINE_GROUP_SIZE <= GROUP_MAX);
});
