"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import playersData from "@/data/players.json";
import type { CategoryId, Player } from "./types";
import { advanceAfterReveal, awardNextFreePlayer, createDraft, createDraftFromPool, placeUserPick, submitUserAction, type DraftState } from "./draft";
import { simulateSeries, type SeriesResult } from "./simulation";
import { setSeed } from "./rng";
import { challengeSeed } from "./challenge";
import { dailyThemeSeed } from "./dailyThemes";

interface GameContextValue {
  players: Player[];
  category: CategoryId | null;
  draft: DraftState | null;
  series: SeriesResult | null;
  /** The weekly challenge this game belongs to, or null for a normal game. */
  challengeWeek: string | null;
  /** The daily theme date label, or null for a non-daily game. */
  dailyDate: string | null;
  startDraft: (category: CategoryId, challengeWeek?: string | null) => void;
  startDailyDraft: (dateLabel: string, themeId: string, pool: Player[]) => void;
  submitUserBid: (amount: number) => void;
  submitUserPass: () => void;
  advanceReveal: () => void;
  advanceFreeAward: () => void;
  placePick: (slotIndex: number) => void;
  finishDraftAndSimulate: () => void;
  resetGame: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

const PLAYERS = playersData as Player[];

export function GameProvider({ children }: { children: ReactNode }) {
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [series, setSeries] = useState<SeriesResult | null>(null);
  const [challengeWeek, setChallengeWeek] = useState<string | null>(null);
  const [dailyDate, setDailyDate] = useState<string | null>(null);

  const startDraft = useCallback((cat: CategoryId, week: string | null = null) => {
    // Seed before anything draws: the pool is drawn inside createDraft.
    setSeed(week ? challengeSeed(week) : null);
    setChallengeWeek(week);
    setDailyDate(null);
    setCategory(cat);
    setSeries(null);
    setDraft(createDraft(cat, PLAYERS));
  }, []);

  const startDailyDraft = useCallback((dateLabel: string, themeId: string, pool: Player[]) => {
    setSeed(null); // random each play — no leaderboard to compare against
    setChallengeWeek(null);
    setDailyDate(dateLabel);
    setCategory(themeId as CategoryId);
    setSeries(null);
    setDraft(createDraftFromPool(themeId as CategoryId, pool));
  }, []);

  const submitUserBid = useCallback((amount: number) => {
    setDraft((prev) => (prev ? submitUserAction(prev, { passed: false, amount }) : prev));
  }, []);

  const submitUserPass = useCallback(() => {
    setDraft((prev) => (prev ? submitUserAction(prev, { passed: true }) : prev));
  }, []);

  const advanceReveal = useCallback(() => {
    setDraft((prev) => (prev ? advanceAfterReveal(prev) : prev));
  }, []);

  const advanceFreeAward = useCallback(() => {
    setDraft((prev) => (prev ? awardNextFreePlayer(prev) : prev));
  }, []);

  const placePick = useCallback((slotIndex: number) => {
    setDraft((prev) => (prev ? placeUserPick(prev, slotIndex) : prev));
  }, []);

  const finishDraftAndSimulate = useCallback(() => {
    setDraft((prev) => {
      if (!prev) return prev;
      setSeries(simulateSeries(prev.userRoster, prev.cpuRoster));
      return prev;
    });
  }, []);

  const resetGame = useCallback(() => {
    setSeed(null);
    setChallengeWeek(null);
    setDailyDate(null);
    setCategory(null);
    setDraft(null);
    setSeries(null);
  }, []);

  return (
    <GameContext.Provider
      value={{
        players: PLAYERS,
        category,
        draft,
        series,
        challengeWeek,
        dailyDate,
        startDraft,
        startDailyDraft,
        submitUserBid,
        submitUserPass,
        advanceReveal,
        advanceFreeAward,
        placePick,
        finishDraftAndSimulate,
        resetGame,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within a GameProvider");
  return ctx;
}
