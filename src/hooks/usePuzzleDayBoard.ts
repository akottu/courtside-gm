"use client";

import { useEffect, useState } from "react";
import { fetchDayBoard, startPuzzle } from "@/data/puzzleBoards";
import { reportError } from "@/data/reportError";
import { dayBoardRows, type DayBoardFormat, type DayBoardRow } from "@/domain/modes/puzzleBoards";
import { useAuth } from "./AuthContext";

/**
 * Today's puzzle was opened: for a signed-in player, the database keeps the
 * first opening, to time the try on the day board. `on` is false for practice
 * and endless play, which aren't on the board. Returns when the clock started
 * (ms): the first opening on record, or this page's opening until the database
 * answers (and for signed-out players). Null when off.
 */
export function usePuzzleStart(format: DayBoardFormat, on: boolean): number | null {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [startedAt, setStartedAt] = useState<number | null>(null);
  useEffect(() => {
    if (!on) {
      setStartedAt(null);
      return;
    }
    setStartedAt(Date.now());
    if (!userId) return;
    let active = true;
    void startPuzzle(format).then((r) => {
      // A failed start only leaves this try untimed on the board; report it and play on.
      if (!r.ok) reportError(new Error(r.error), `start_puzzle ${format}`);
      else if (active && r.startedAt !== null) setStartedAt(r.startedAt);
    });
    return () => {
      active = false;
    };
  }, [format, on, userId]);
  return on ? startedAt : null;
}

/**
 * A day's board for `format`, loaded when `on` and again whenever `refresh`
 * changes (after a try is saved). Null until the first load comes back.
 */
export function usePuzzleDayBoard(
  format: DayBoardFormat,
  day: string,
  { on = true, refresh = 0 }: { on?: boolean; refresh?: unknown } = {},
): { rows: DayBoardRow[] | null; error: string | null } {
  const [rows, setRows] = useState<DayBoardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    let active = true;
    void fetchDayBoard(format, day).then((r) => {
      if (!active) return;
      setRows(r.ok ? dayBoardRows(format, r.rows) : []);
      setError(r.ok ? null : r.error);
    });
    return () => {
      active = false;
    };
  }, [format, day, on, refresh]);
  return { rows, error };
}
