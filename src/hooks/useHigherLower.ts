"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import type { RatedOutcome } from "./useDailyRating";
import { readDailyDone, readLocalBest, sendRun, writeDailyDone, writeLocalBest } from "@/data/higherLower";
import { fetchMyPuzzleDay } from "@/data/puzzleBoards";
import {
  countsTowardBest,
  dailyRunSeed,
  endlessSeed,
  higherLowerRun,
  isRight,
  type Guess,
} from "@/domain/modes/higherLower";
import { currentDay } from "@/domain/progression/missions";
import { useRecordPuzzleDay } from "./usePuzzleDays";
import type { Player } from "@/domain/types";

export type HlPhase = "guess" | "reveal" | "over";

/**
 * One Higher or Lower run: the day's (the same for everyone, one counted try)
 * or endless. Tracks the guesses, the streak and this browser's best, and
 * sends the finished run to the board when signed in.
 */
export function useHigherLower(daily: boolean) {
  const { user } = useAuth();
  const recordDay = useRecordPuzzleDay("higher-lower");
  const day = currentDay();
  // The endless seed is picked in the browser after load, so server and client render the same first frame.
  const [endless, setEndless] = useState<string | null>(null);
  useEffect(() => {
    if (!daily) setEndless(endlessSeed(Math.random()));
  }, [daily]);
  const seed = daily ? dailyRunSeed(day) : endless;
  const run: Player[] = useMemo(() => (seed ? higherLowerRun(seed) : []), [seed]);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [phase, setPhase] = useState<HlPhase>("guess");
  const [best, setBest] = useState(0);
  const [doneToday, setDoneToday] = useState<number | null>(null);
  // The server's answer: whether it's on the board, the best, and (the day's run) how the rating moved.
  const [board, setBoard] = useState<{ counted: boolean; best: number; rating?: RatedOutcome } | null>(null);
  useEffect(() => {
    setBest(readLocalBest());
    setDoneToday(readDailyDone(day));
  }, [day]);
  // Today's run played on another device (signed in): it's done here too.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!daily || !userId || readDailyDone(day) !== null) return;
    let active = true;
    void fetchMyPuzzleDay(day).then((r) => {
      const streak = r.ok ? r.rows.find((x) => x.format === "higher-lower")?.result?.streak : undefined;
      if (!active || streak === undefined) return;
      writeDailyDone(day, streak);
      setDoneToday(streak);
    });
    return () => {
      active = false;
    };
  }, [daily, day, userId]);

  const index = guesses.length - (phase === "guess" ? 0 : 1);
  const streak = guesses.filter((g, i) => run[i + 1] && isRight(run[i], run[i + 1], g)).length;
  const shown = run[Math.max(0, index)] ?? null;
  const next = run[Math.max(0, index) + 1] ?? null;
  const lastRight =
    phase !== "guess" && guesses.length > 0 && shown && next ? isRight(shown, next, guesses[guesses.length - 1]) : null;

  const guess = useCallback(
    (g: Guess) => {
      if (phase !== "guess" || !shown || !next) return;
      const all = [...guesses, g];
      setGuesses(all);
      const right = isRight(shown, next, g);
      const finished = !right || all.length >= run.length - 1;
      setPhase(finished ? "over" : "reveal");
      if (!finished) return;
      const final = all.filter((x, i) => isRight(run[i], run[i + 1], x)).length;
      const finishedHereBefore = daily && readDailyDone(day) !== null;
      // The best counts saved runs only: a retry at the day's run never raises it.
      const keepBest = (serverCounted: boolean | null) => {
        if (!countsTowardBest(daily, finishedHereBefore, serverCounted) || final <= readLocalBest()) return;
        writeLocalBest(final);
        setBest(final);
      };
      if (daily) {
        writeDailyDone(day, final);
        setDoneToday(final);
        recordDay(`${final} in a row`);
      }
      if (user && seed) {
        void sendRun(seed, all).then((res) => {
          keepBest(res.ok ? res.counted : null);
          if (res.ok) setBoard({ counted: res.counted, best: res.best, rating: res.rating });
        });
      } else {
        keepBest(null);
      }
    },
    [phase, shown, next, guesses, run, daily, day, user, seed, recordDay],
  );

  /** After a right guess's reveal: the next player comes up. */
  const advance = useCallback(() => {
    if (phase === "reveal") setPhase("guess");
  }, [phase]);

  /** A new endless run. */
  const restart = useCallback(() => {
    setGuesses([]);
    setPhase("guess");
    setBoard(null);
    if (!daily) setEndless(endlessSeed(Math.random()));
  }, [daily]);

  return {
    day,
    seed,
    shown,
    next,
    phase,
    streak,
    best,
    lastRight,
    guess,
    advance,
    restart,
    doneToday,
    board,
    signedIn: !!user,
  };
}
