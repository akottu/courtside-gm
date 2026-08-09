import { ROSTER_POSITIONS } from "./types";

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
