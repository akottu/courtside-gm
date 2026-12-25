// Every Perfect Team puzzle can be solved: some five of its players fit the
// budget (puzzlePlayers, src/domain/modes/perfectPuzzles.ts, over the real pools).
// A puzzle where none does refuses every team the player sends.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parsePuzzleId,
  PERFECT_BOARD,
  POOL_PUZZLE_FIRST,
  poolPuzzleId,
  PUZZLES_PER_POOL,
  puzzlePlayers,
} from "@/domain/modes/perfectPuzzles";
import { costOf, PERFECT_BUDGET, PERFECT_ROSTER } from "@/domain/modes/perfectTeam";
import { viablePools } from "@/domain/players/randomPool";
import { getPool } from "@/domain/players/pools";
import { onePerPlayer } from "@/domain/players/categories";

const POOLS = viablePools();
/** The daily puzzles checked: 2025 through 2034. */
const FIRST_DAY = Date.UTC(2025, 0, 1);
const LAST_DAY = Date.UTC(2034, 11, 31);
const DAY_MS = 86_400_000;

/** The ids among these whose five cheapest players cost more than the budget. */
function unsolvable(ids: string[]): string[] {
  return ids.filter((id) => {
    const ref = parsePuzzleId(id, POOLS, "2099-12-31")!;
    const cheapest = [...puzzlePlayers(ref)].sort((a, b) => a.price - b.price).slice(0, PERFECT_ROSTER);
    return costOf(cheapest) > PERFECT_BUDGET;
  });
}

test("every pool's practice puzzles, on either board, have a five within the budget", () => {
  const ids = POOLS.flatMap((pool) =>
    Array.from({ length: 2 * PUZZLES_PER_POOL }, (_, i) => poolPuzzleId(pool, i + 1)),
  );
  assert.deepEqual(unsolvable(ids), []);
});

test("the puzzles offered now deal a full board of different players wherever the pool has them", () => {
  const short: string[] = [];
  for (const pool of POOLS) {
    const ref = parsePuzzleId(poolPuzzleId(pool, POOL_PUZZLE_FIRST), POOLS, "2099-12-31")!;
    const names = puzzlePlayers(ref).map((p) => p.player.name);
    if (new Set(names).size !== names.length) short.push(`${pool}: a player twice`);
    const has = onePerPlayer(getPool(pool)).length;
    if (names.length !== Math.min(PERFECT_BOARD, has)) short.push(`${pool}: ${names.length} of ${has} players`);
  }
  assert.deepEqual(short, []);
});

test("every day's puzzle from 2025 through 2034 has a five within the budget", () => {
  const ids: string[] = [];
  for (let d = FIRST_DAY; d <= LAST_DAY; d += DAY_MS) ids.push(`d~${new Date(d).toISOString().slice(0, 10)}`);
  assert.deepEqual(unsolvable(ids), []);
});
