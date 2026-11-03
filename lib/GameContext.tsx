"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import playersData from "@/data/players.json";
import type { CategoryId, Player } from "./types";
import { advanceAfterReveal, awardNextFreePlayer, createDraft, placeUserPick, submitUserAction, type DraftState } from "./draft";
import { simulateSeries, type SeriesResult } from "./simulation";

interface GameContextValue {
  players: Player[];
  category: CategoryId | null;
  draft: DraftState | null;
  series: SeriesResult | null;
  startDraft: (category: CategoryId) => void;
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

  const startDraft = useCallback((cat: CategoryId) => {
    setCategory(cat);
    setSeries(null);
    setDraft(createDraft(cat, PLAYERS));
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
        startDraft,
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
