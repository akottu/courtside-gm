"use client";

import { useCallback, useState } from "react";
import { fetchNextPuzzle, sendPuzzleAttempt, type PuzzleAttemptOutcome } from "@/data/perfectPuzzles";

export type PuzzleAttemptState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "done"; outcome: PuzzleAttemptOutcome }
  | { status: "failed"; error: string };

/** Rated Perfect Team puzzles: send an attempt, and ask for the next puzzle. */
export function usePuzzleRating() {
  const [attempt, setAttempt] = useState<PuzzleAttemptState>({ status: "idle" });

  const submit = useCallback(async (puzzleId: string, picks: number[]) => {
    setAttempt({ status: "sending" });
    const res = await sendPuzzleAttempt(puzzleId, picks);
    setAttempt(res.ok ? { status: "done", outcome: res } : { status: "failed", error: res.error });
  }, []);

  const reset = useCallback(() => setAttempt({ status: "idle" }), []);

  /** The next puzzle's id, or null if it couldn't be fetched (signed out, offline). */
  const next = useCallback(async (): Promise<string | null> => {
    const res = await fetchNextPuzzle();
    return res.ok ? res.id : null;
  }, []);

  return { attempt, submit, reset, next };
}
