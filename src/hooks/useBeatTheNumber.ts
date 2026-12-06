"use client";

import { useRecordPuzzleDay } from "./usePuzzleDays";
import { useEffect, useMemo, useState } from "react";
import { fetchBeatBoard, submitBeat, type BeatBoardRow } from "@/data/beatTheNumber";
import { supabase } from "@/data/supabase";
import { dailyBeatId, isBeatId, makeBeatPuzzle, playBeat, type BeatResult } from "@/domain/modes/beatTheNumber";
import { currentDay } from "@/domain/progression/missions";
import { useAuth } from "./AuthContext";
import { readCached, writeCached } from "./useCachedState";
import type { RatedAttemptState } from "./useDailyRating";

export type { BeatBoardRow };

/**
 * A Beat the Number puzzle: today's (no id) or a practice one. Picks, the
 * series once played, and for today's: whether the try counted on the
 * server (the first one does) and the day's board. Today's try is remembered
 * in this browser, so coming back shows it.
 */
export function useBeatTheNumber(practiceId: string | null) {
  const { user } = useAuth();
  const day = currentDay();
  const id = practiceId && isBeatId(practiceId, day) ? practiceId : dailyBeatId(day);
  const daily = id.startsWith("d~");
  const recordDay = useRecordPuzzleDay("beat-the-number");
  const puzzle = useMemo(() => makeBeatPuzzle(id), [id]);
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<BeatResult | null>(null);
  const [counted, setCounted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Today's try as a rated game against the day's puzzle (at or under par wins, up to 3 over draws).
  const [rating, setRating] = useState<RatedAttemptState>({ status: "idle" });

  // Today's try, if this browser played it already.
  useEffect(() => {
    setPicked([]);
    setResult(null);
    setCounted(null);
    if (!daily) return;
    const saved = readCached<number[]>(`beat:${id}`);
    if (saved) {
      setPicked(saved);
      setResult(playBeat(puzzle, saved));
    }
  }, [id, daily, puzzle]);

  const [board, setBoard] = useState<BeatBoardRow[] | null>(null);
  const [boardTick, setBoardTick] = useState(0);
  useEffect(() => {
    if (!daily || !supabase) return;
    let active = true;
    void fetchBeatBoard(supabase, day).then((r) => {
      if (active) setBoard(r.ok ? r.rows : []);
    });
    return () => {
      active = false;
    };
  }, [daily, day, boardTick]);

  function toggle(playerId: number) {
    if (result) return;
    setPicked((now) => (now.includes(playerId) ? now.filter((x) => x !== playerId) : [...now, playerId]));
  }

  async function play() {
    const r = playBeat(puzzle, picked);
    if (!r) return;
    setResult(r);
    if (!daily) return;
    writeCached(`beat:${id}`, picked);
    recordDay(
      r.toPar === null ? "Lost the series" : r.toPar === 0 ? "Even par" : `${r.toPar > 0 ? "+" : ""}${r.toPar} to par`,
    );
    if (!user) return;
    setRating({ status: "sending" });
    const sent = await submitBeat(day, picked);
    if (sent.ok) {
      setCounted(sent.counted);
      setRating(sent.rating ? { status: "done", outcome: sent.rating } : { status: "failed", error: "not rated" });
    } else {
      setError(sent.error);
      setRating({ status: "failed", error: sent.error });
    }
    setBoardTick((t) => t + 1);
  }

  return { puzzle, daily, day, picked, toggle, play, result, counted, error, board, rating };
}
