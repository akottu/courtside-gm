import type { PuzzleResult } from "@/domain/modes/perfectPuzzles";
import { postAsUser } from "./getAccessToken";

export interface PuzzleAttemptOutcome {
  rated: boolean;
  score: number;
  best: number;
  result: PuzzleResult;
  rating: number;
  change: number;
  puzzleRating: number;
  /** Coins the first try at the day's puzzle earned. */
  coins?: number;
}

/** Sends a finished Perfect Team puzzle to be scored (and rated, the first time). */
export function sendPuzzleAttempt(puzzleId: string, picks: number[]) {
  return postAsUser<PuzzleAttemptOutcome>("/api/perfect-team/attempt", { puzzleId, picks });
}

/** The next rated puzzle for the signed-in player. */
export function fetchNextPuzzle() {
  return postAsUser<{ id: string; rating: number }>("/api/perfect-team/next", {});
}
