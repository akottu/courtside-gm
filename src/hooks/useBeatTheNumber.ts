"use client";

import { useMyPuzzleTry, useRecordPuzzleDay } from "./usePuzzleDays";
import { useEffect, useMemo, useState } from "react";
import { submitBeat } from "@/data/beatTheNumber";
import { dailyBeatId, isBeatId, makeBeatPuzzle, playBeat, type BeatResult } from "@/domain/modes/beatTheNumber";
import { currentDay } from "@/domain/progression/missions";
import { useAuth } from "./AuthContext";
import { readCached, writeCached } from "./useCachedState";
import type { RatedAttemptState } from "./useDailyRating";

/**
 * A Power Golf puzzle: today's (no id) or a practice one. Picks, the
 * series once played, and whether the try counted on the server (the first
 * try at each puzzle is rated; today's also goes on the day's board). Today's
 * try is remembered in this browser, so coming back shows it.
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
  // Opened on a try already played (this browser or another device), not played here.
  const [reopened, setReopened] = useState(false);
  const [counted, setCounted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The try as a rated game against the puzzle (at or under par wins, up to 3 over draws).
  const [rating, setRating] = useState<RatedAttemptState>({ status: "idle" });

  // Today's try, if this browser played it already.
  useEffect(() => {
    setPicked([]);
    setResult(null);
    setCounted(null);
    setReopened(false);
    setRating({ status: "idle" });
    setError(null);
    if (!daily) return;
    const saved = readCached<number[]>(`beat:${id}`);
    if (saved) {
      setPicked(saved);
      setResult(playBeat(puzzle, saved));
      setReopened(true);
    }
  }, [id, daily, puzzle]);
  // Or played on another device: the account's picks reopen its recap here too.
  const mine = useMyPuzzleTry("beat-the-number", daily);
  useEffect(() => {
    if (!daily || !mine?.picks || readCached<number[]>(`beat:${id}`)) return;
    const r = playBeat(puzzle, mine.picks);
    if (!r) return;
    writeCached(`beat:${id}`, mine.picks);
    setPicked(mine.picks);
    setResult(r);
    setReopened(true);
  }, [mine, daily, id, puzzle]);

  // Counts the tries sent, so the day board reloads once one is saved.
  const [saves, setSaves] = useState(0);

  function toggle(playerId: number) {
    if (result) return;
    setPicked((now) => (now.includes(playerId) ? now.filter((x) => x !== playerId) : [...now, playerId]));
  }

  async function play() {
    const r = playBeat(puzzle, picked);
    if (!r) return;
    setResult(r);
    if (daily) {
      writeCached(`beat:${id}`, picked);
      recordDay(
        r.toPar === null
          ? "Lost the series"
          : r.toPar === 0
            ? "Even par"
            : `${r.toPar > 0 ? "+" : ""}${r.toPar} to par`,
      );
    }
    if (!user) return;
    setRating({ status: "sending" });
    const sent = await submitBeat(daily ? { day } : { puzzle: id }, picked);
    if (sent.ok) {
      setCounted(sent.counted);
      setRating(sent.rating ? { status: "done", outcome: sent.rating } : { status: "failed", error: "not rated" });
    } else {
      setError(sent.error);
      setRating({ status: "failed", error: sent.error });
    }
    setSaves((t) => t + 1);
  }

  return { puzzle, daily, day, picked, toggle, play, result, reopened, counted, error, saves, rating };
}
