"use client";

import { useCallback, useEffect, useState } from "react";
import { readPuzzleDay, writePuzzleDay } from "@/data/puzzleDays";
import { PUZZLES } from "@/domain/modes/puzzles";
import { currentDay } from "@/domain/progression/missions";

/** Today's result for each puzzle this browser has finished (by puzzle id). */
export function usePuzzleDays(): Record<string, string | null> {
  const [done, setDone] = useState<Record<string, string | null>>({});
  useEffect(() => {
    const day = currentDay();
    setDone(Object.fromEntries(PUZZLES.map((p) => [p.id, readPuzzleDay(p.id, day)])));
  }, []);
  return done;
}

/** Records today's result for a puzzle ("7 in a row", "Perfect!"). */
export function useRecordPuzzleDay(puzzle: string) {
  return useCallback((result: string) => writePuzzleDay(puzzle, currentDay(), result), [puzzle]);
}
