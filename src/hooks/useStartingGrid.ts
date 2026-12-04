"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { readGridGuesses, writeGridGuesses } from "@/data/startingGrid";
import {
  dailyGridSeed,
  GRID_GUESSES,
  GRID_SIZE,
  makeGrid,
  playGrid,
  type GridGuess,
} from "@/domain/modes/startingGrid";
import { currentDay } from "@/domain/progression/missions";
import { sendGridTry } from "@/data/dailyRatings";
import { useAuth } from "./AuthContext";
import { useDailyRating } from "./useDailyRating";
import { useRecordPuzzleDay } from "./usePuzzleDays";

/**
 * One Starting Five Grid: today's (kept across reloads, one per day) or a
 * practice one. Guesses are played by the rules (playGrid); the grid is over
 * when it's full, the guesses run out, or the player gives up.
 */
export function useStartingGrid(daily: boolean) {
  const day = currentDay();
  const [practice, setPractice] = useState<string | null>(null);
  useEffect(() => {
    // Picked in the browser after load, so the server's first render and the browser's match.
    if (!daily) setPractice(`grid-x-${Math.floor(Math.random() * 36 ** 8).toString(36)}`);
  }, [daily]);
  const seed = daily ? dailyGridSeed(day) : practice;
  const grid = useMemo(() => (seed ? makeGrid(seed) : null), [seed]);
  const [guesses, setGuesses] = useState<GridGuess[]>([]);
  const [gaveUp, setGaveUp] = useState(false);
  const recordDay = useRecordPuzzleDay("starting-grid");
  useEffect(() => {
    if (daily && seed) setGuesses(readGridGuesses(seed));
  }, [daily, seed]);

  const { filled, used } = useMemo(
    () => (grid ? playGrid(grid, guesses) : { filled: [] as (number | null)[][], used: 0 }),
    [grid, guesses],
  );
  const right = filled.flat().filter((x) => x !== null).length;
  const over = gaveUp || used >= GRID_GUESSES || right === GRID_SIZE * GRID_SIZE;

  useEffect(() => {
    if (over && daily && guesses.length > 0) recordDay(`${right}/${GRID_SIZE * GRID_SIZE}`);
  }, [over, daily, guesses.length, right, recordDay]);

  // Today's grid, finished and signed in: rated on the server (all nine wins, seven or eight draws).
  const { user } = useAuth();
  const rating = useDailyRating();
  const sendRating = rating.send;
  useEffect(() => {
    if (over && daily && user && guesses.length > 0) void sendRating(() => sendGridTry(day, guesses));
  }, [over, daily, user, guesses, day, sendRating]);

  /** Names a player for a square; true if he fits. */
  const guess = useCallback(
    (row: number, col: number, playerId: number): boolean => {
      if (!grid || over) return false;
      const all = [...guesses, { row, col, playerId }];
      setGuesses(all);
      if (daily && seed) writeGridGuesses(seed, all);
      return playGrid(grid, all).filled[row][col] === playerId;
    },
    [grid, over, guesses, daily, seed],
  );

  const newPractice = useCallback(() => {
    setGuesses([]);
    setGaveUp(false);
    setPractice(`grid-x-${Math.floor(Math.random() * 36 ** 8).toString(36)}`);
  }, []);

  /** Who's already been named (right or wrong), so the search can mark them. */
  const named = useMemo(() => new Set(guesses.map((g) => g.playerId)), [guesses]);

  return {
    day,
    grid,
    filled,
    used,
    left: GRID_GUESSES - used,
    right,
    over,
    named,
    guess,
    giveUp: () => setGaveUp(true),
    newPractice,
    rating: rating.state,
    signedIn: !!user,
  };
}
