"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchMyPuzzleDay } from "@/data/puzzleBoards";
import { readPuzzleDay, writePuzzleDay } from "@/data/puzzleDays";
import { reportError } from "@/data/reportError";
import { myPuzzleDays } from "@/domain/modes/puzzleBoards";
import { PUZZLES } from "@/domain/modes/puzzles";
import { currentDay } from "@/domain/progression/missions";
import { useAuth } from "./AuthContext";

/**
 * Today's result for each puzzle the player has finished (by puzzle id): what
 * this browser recorded, and for a signed-in player whatever their account
 * has from any device (the server's saved tries), so a puzzle done on the
 * computer shows as done on the phone. What the account has is also kept in
 * this browser, for the screens that read it from there.
 */
export function usePuzzleDays(): Record<string, string | null> {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [done, setDone] = useState<Record<string, string | null>>({});
  useEffect(() => {
    const day = currentDay();
    const local = () => Object.fromEntries(PUZZLES.map((p) => [p.id, readPuzzleDay(p.id, day)]));
    setDone(local());
    if (!userId) return;
    let active = true;
    void fetchMyPuzzleDay(day).then((r) => {
      if (!active) return;
      // Not loaded: what this browser knows still shows.
      if (!r.ok) return reportError(new Error(r.error), "get_my_puzzle_day");
      for (const [id, result] of Object.entries(myPuzzleDays(r.rows))) {
        if (result && !readPuzzleDay(id, day)) writePuzzleDay(id, day, result);
      }
      setDone(local());
    });
    return () => {
      active = false;
    };
  }, [userId]);
  return done;
}

/** Records today's result for a puzzle ("7 in a row", "Perfect!"). */
export function useRecordPuzzleDay(puzzle: string) {
  return useCallback((result: string) => writePuzzleDay(puzzle, currentDay(), result), [puzzle]);
}
