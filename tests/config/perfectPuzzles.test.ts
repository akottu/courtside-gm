// Every Perfect Team puzzle can be solved: some five of its players fit the
// budget (puzzlePlayers, src/domain/modes/perfectPuzzles.ts, over the real pools).
// A puzzle where none does refuses every team the player sends.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePuzzleId, poolPuzzleId, PUZZLES_PER_POOL, puzzlePlayers } from "@/domain/modes/perfectPuzzles";
import { costOf, PERFECT_BUDGET, PERFECT_ROSTER } from "@/domain/modes/perfectTeam";
import { viablePools } from "@/domain/players/randomPool";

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

test("every pool's practice puzzles have a five within the budget", () => {
  const ids = POOLS.flatMap((pool) => Array.from({ length: PUZZLES_PER_POOL }, (_, i) => poolPuzzleId(pool, i + 1)));
  assert.deepEqual(unsolvable(ids), []);
});

test("every day's puzzle from 2025 through 2034 has a five within the budget", () => {
  const ids: string[] = [];
  for (let d = FIRST_DAY; d <= LAST_DAY; d += DAY_MS) ids.push(`d~${new Date(d).toISOString().slice(0, 10)}`);
  assert.deepEqual(unsolvable(ids), []);
});
