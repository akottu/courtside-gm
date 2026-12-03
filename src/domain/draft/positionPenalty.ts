import { ROSTER_POSITIONS } from "@/domain/types";

const POSITION_ORDER: Record<string, number> = { PG: 1, SG: 2, SF: 3, PF: 4, C: 5 };

// Distance from whichever eligible position is closest to the slot.
export function positionDistance(eligiblePositions: string[], slotPosition: string): number {
  const b = POSITION_ORDER[slotPosition];
  if (b === undefined) return 0;
  let min = Infinity;
  for (const pos of eligiblePositions) {
    const a = POSITION_ORDER[pos];
    if (a === undefined) continue;
    min = Math.min(min, Math.abs(a - b));
  }
  return min === Infinity ? 0 : min;
}

const PENALTY_BY_DISTANCE = [0, 2, 5, 8, 12];

export function positionPenalty(distance: number): number {
  return PENALTY_BY_DISTANCE[distance] ?? PENALTY_BY_DISTANCE[PENALTY_BY_DISTANCE.length - 1];
}

export function penaltyForSlot(eligiblePositions: string[], slotIndex: number): number {
  const slotPosition = ROSTER_POSITIONS[slotIndex];
  return positionPenalty(positionDistance(eligiblePositions, slotPosition));
}

export function effectiveRating(rating: number, eligiblePositions: string[], slotIndex: number): number {
  return Math.max(0, rating - penaltyForSlot(eligiblePositions, slotIndex));
}

/**
 * Given an array of player position lists (one per filled roster slot),
 * returns the optimal slot assignment that minimizes total position penalties.
 * With 5 players this is just 120 permutations — trivial to brute-force.
 *
 * Returns the best permutation as an array where result[i] = the slot index
 * player i should go into. Only considers non-null entries.
 */
export function optimalAssignment(players: { positions: string[] }[]): number[] {
  const n = players.length;
  if (n === 0) return [];
  if (n === 1) return [0];

  // The answer depends only on the position lists, so it's cached by them: the
  // same handful of lineups are seated thousands of times in a draft or series.
  const key = players.map((p) => p.positions.join("/")).join("|");
  const known = assignmentCache.get(key);
  if (known) return [...known];
  const best = searchAssignment(players);
  if (assignmentCache.size >= ASSIGNMENT_CACHE_LIMIT) assignmentCache.clear();
  assignmentCache.set(key, best);
  return [...best];
}

const ASSIGNMENT_CACHE_LIMIT = 10_000;
const assignmentCache = new Map<string, number[]>();

function searchAssignment(players: { positions: string[] }[]): number[] {
  const n = players.length;

  const slots = Array.from({ length: n }, (_, i) => i);
  let bestPerm = slots;
  let bestPenalty = Infinity;

  // Generate all permutations of slot assignments
  function permute(arr: number[], start: number) {
    if (start === arr.length) {
      let total = 0;
      for (let i = 0; i < n; i++) {
        total += penaltyForSlot(players[i].positions, arr[i]);
      }
      if (total < bestPenalty) {
        bestPenalty = total;
        bestPerm = [...arr];
      }
      return;
    }
    for (let i = start; i < arr.length; i++) {
      [arr[start], arr[i]] = [arr[i], arr[start]];
      permute(arr, start + 1);
      [arr[start], arr[i]] = [arr[i], arr[start]];
    }
  }

  permute([...slots], 0);
  return bestPerm;
}
