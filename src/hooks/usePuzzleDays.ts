"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchMyPuzzleDay } from "@/data/puzzleBoards";
import { readPuzzleDay, writePuzzleDay } from "@/data/puzzleDays";
import { reportError } from "@/data/reportError";
import { myPuzzleDays, type DayBoardFormat, type MyPuzzleDayRaw } from "@/domain/modes/puzzleBoards";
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

/** What the account has for today's try at a puzzle: its result, picks or moves. */
export type MyPuzzleTry = NonNullable<MyPuzzleDayRaw["result"]>;

/**
 * The signed-in player's own try at today's `format` puzzle, from any device:
 * undefined while loading (or `on` is false, or signed out), null when
 * there's none. A puzzle uses its picks or moves to reopen the recap.
 */
export function useMyPuzzleTry(format: DayBoardFormat, on: boolean): MyPuzzleTry | null | undefined {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [found, setFound] = useState<MyPuzzleTry | null | undefined>(undefined);
  useEffect(() => {
    setFound(undefined);
    if (!on || !userId) return;
    let active = true;
    void fetchMyPuzzleDay(currentDay()).then((r) => {
      if (!active) return;
      if (!r.ok) {
        reportError(new Error(r.error), "get_my_puzzle_day");
        return setFound(null);
      }
      setFound(r.rows.find((x) => x.format === format)?.result ?? null);
    });
    return () => {
      active = false;
    };
  }, [format, on, userId]);
  return found;
}
