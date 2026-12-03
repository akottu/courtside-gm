/**
 * Action: each real player's best card across every pool (bestEntries, used by
 * Franchise to build its player list): the highest-rated entry, and when two
 * pools rate him the same, the one in the earlier pool (poolIds order).
 *
 * Invalid input: none, it takes no arguments (it reads the generated pool data).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { bestEntries, poolEntries, poolIds } from "@/domain/players/poolData";
import type { PoolEntry } from "@/domain/types";

// Every entry of every pool, in pool order then file order: the oracle.
const ALL: PoolEntry[] = poolIds().flatMap((id) => poolEntries(id));
const BEST = bestEntries();
const bestOf = (playerId: number) => BEST.find((e) => e.playerId === playerId);

// ── Happy path ────────────────────────────────────────────────────────────────

test("every player in any pool appears exactly once", () => {
  const ids = BEST.map((e) => e.playerId);
  assert.equal(new Set(ids).size, ids.length, "a player appears twice");
  assert.deepEqual(
    [...ids].sort((a, b) => a - b),
    Array.from(new Set(ALL.map((e) => e.playerId))).sort((a, b) => a - b),
  );
});

test("each player's entry is his highest rating in any pool, as that pool's full entry", () => {
  for (const e of BEST) {
    const his = ALL.filter((x) => x.playerId === e.playerId);
    assert.equal(e.rating, Math.max(...his.map((x) => x.rating)), e.name);
    assert.ok(
      his.some((x) => x.entryId === e.entryId),
      `${e.name}: ${e.entryId} is a real entry`,
    );
    assert.deepEqual(
      e,
      his.find((x) => x.entryId === e.entryId),
      `${e.name}: same as in its pool`,
    );
  }
});

test("a tie for a player's best rating goes to the entry in the earliest pool", () => {
  let tied = 0;
  for (const e of BEST) {
    const his = ALL.filter((x) => x.playerId === e.playerId);
    const tops = his.filter((x) => x.rating === e.rating);
    if (tops.length < 2) continue;
    tied++;
    assert.equal(e.entryId, tops[0].entryId, e.name);
  }
  assert.ok(tied > 0, "the content has a player rated the same in two pools");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a lower-rated card in an earlier pool loses to a higher one in a later pool", () => {
  const lowFirst = BEST.find((e) => {
    const his = ALL.filter((x) => x.playerId === e.playerId);
    return his[0].rating < e.rating;
  });
  assert.ok(lowFirst, "the content has a player whose first card isn't his best");
  const first = ALL.find((x) => x.playerId === lowFirst.playerId)!;
  assert.notEqual(bestOf(lowFirst.playerId)?.entryId, first.entryId);
});
