/**
 * Starting states for Perfect Team puzzle tests: real puzzles (a pool's nth
 * draw) and small made-up ones whose best team is quick to search.
 */
import { parsePuzzleId, poolPuzzleId, type PuzzleRef } from "@/domain/modes/perfectPuzzles";
import type { PricedPlayer } from "@/domain/modes/perfectTeam";
import { viablePools } from "@/domain/players/randomPool";
import { random, withSeed } from "@/domain/rng";
import { madeUpPlayer } from "./draft";

export const POOLS = viablePools();
export const TODAY = "2026-12-03";

/** `n` real pool puzzles, one per pool from the start of the list, each a different draw number. */
export const realPuzzles = (n: number): PuzzleRef[] =>
  POOLS.slice(0, n).map((cat, i) => parsePuzzleId(poolPuzzleId(cat, (i % 7) + 1), POOLS, TODAY)!);

const POSITIONS = ["PG", "SG", "SF", "PF", "C"];
/**
 * A made-up puzzle of `size` players (each from his own team, two at each of
 * the first positions), rated 78–89 and priced $3–$7 by `seed`: close enough
 * that the weaker CPU levels misjudge it, small enough to search quickly.
 */
export function madeUpPuzzle(seed: string, size = 8): PricedPlayer[] {
  return withSeed(seed, () =>
    Array.from({ length: size }, (_, i) => ({
      player: madeUpPlayer(78 + Math.floor(random("rating") * 12), [POSITIONS[i % 5]]),
      price: 3 + Math.floor(random("price") * 5),
    })),
  );
}
