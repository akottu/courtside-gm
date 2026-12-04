"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { readConnectionGuesses, writeConnectionGuesses } from "@/data/connections";
import {
  dailyConnectionsSeed,
  GROUP_SIZE,
  judgeGuess,
  makeConnections,
  playConnections,
} from "@/domain/modes/connections";
import { currentDay } from "@/domain/progression/missions";
import { sendConnectionsTry } from "@/data/dailyRatings";
import { useAuth } from "./AuthContext";
import { useDailyRating } from "./useDailyRating";
import { useRecordPuzzleDay } from "./usePuzzleDays";

/** One Connections puzzle: today's (kept across reloads) or a practice one. */
export function useConnections(daily: boolean) {
  const day = currentDay();
  const [practice, setPractice] = useState<string | null>(null);
  useEffect(() => {
    // Picked in the browser after load, so the server's first render and the browser's match.
    if (!daily) setPractice(`connections-x-${Math.floor(Math.random() * 36 ** 8).toString(36)}`);
  }, [daily]);
  const seed = daily ? dailyConnectionsSeed(day) : practice;
  const puzzle = useMemo(() => (seed ? makeConnections(seed) : null), [seed]);
  const [guesses, setGuesses] = useState<number[][]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [order, setOrder] = useState<number[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const recordDay = useRecordPuzzleDay("connections");
  useEffect(() => {
    setGuesses(daily && seed ? readConnectionGuesses(seed) : []);
    setPicked([]);
    setOrder(null);
    setNote(null);
  }, [daily, seed]);

  const state = useMemo(() => (puzzle ? playConnections(puzzle, guesses) : null), [puzzle, guesses]);
  const solvedIds = useMemo(() => new Set(state?.solved.flatMap((g) => g.players) ?? []), [state]);
  const tiles = (order ?? puzzle?.order ?? []).filter((id) => !solvedIds.has(id));

  useEffect(() => {
    if (state?.over && daily && guesses.length > 0)
      recordDay(state.won ? `solved · ${state.mistakes} ${state.mistakes === 1 ? "mistake" : "mistakes"}` : "missed");
  }, [state?.over, state?.won, state?.mistakes, daily, guesses.length, recordDay]);

  // Today's puzzle, finished and signed in: rated on the server (0-1 mistakes wins, more draws).
  const { user } = useAuth();
  const rating = useDailyRating();
  const sendRating = rating.send;
  useEffect(() => {
    if (state?.over && daily && user && guesses.length > 0) void sendRating(() => sendConnectionsTry(day, guesses));
  }, [state?.over, daily, user, guesses, day, sendRating]);

  const toggle = useCallback(
    (id: number) => {
      if (state?.over) return;
      setNote(null);
      setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < GROUP_SIZE ? [...p, id] : p));
    },
    [state?.over],
  );

  const submit = useCallback(() => {
    if (!puzzle || picked.length !== GROUP_SIZE || state?.over) return;
    const before = playConnections(puzzle, guesses);
    const all = [...guesses, picked];
    const after = playConnections(puzzle, all);
    if (after.tries.length === before.tries.length) {
      setNote("You've already tried that.");
      return;
    }
    setGuesses(all);
    if (daily && seed) writeConnectionGuesses(seed, all);
    const v = judgeGuess(puzzle, picked);
    setNote(v.right ? null : v.oneAway ? "One away…" : null);
    setPicked([]);
  }, [puzzle, picked, guesses, state?.over, daily, seed]);

  const shuffle = useCallback(() => {
    setOrder((o) => {
      const next = [...(o ?? puzzle?.order ?? [])];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  }, [puzzle]);

  const newPractice = useCallback(() => {
    setGuesses([]);
    setPracticeSeed(setPractice);
  }, []);

  return {
    day,
    puzzle,
    state,
    tiles,
    picked,
    note,
    toggle,
    submit,
    shuffle,
    deselect: () => setPicked([]),
    newPractice,
    rating: rating.state,
    signedIn: !!user,
  };
}

function setPracticeSeed(set: (s: string) => void) {
  set(`connections-x-${Math.floor(Math.random() * 36 ** 8).toString(36)}`);
}
