"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import type { CategoryId, Player } from "@/domain/types";
import { getPool } from "@/domain/players/pools";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  createDraft,
  reshuffled,
  createDraftFromPool,
  placeUserPick,
  submitUserAction,
  type DraftState,
} from "@/domain/draft/draft";
import { simulateSeries, type SeriesResult } from "@/domain/simulation/simulation";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { seedBrowserGame } from "@/domain/rng";
import { challengeSeed } from "@/domain/progression/weeklyChallenge";
import { challengeFreshRolls, dailyCpu } from "@/domain/progression/boardLevels";
import { resumableGame, useSaveActiveGame } from "./activeGame";

interface GameContextValue {
  players: Player[];
  category: CategoryId | string | null;
  draft: DraftState | null;
  series: SeriesResult | null;
  /** The weekly challenge this game belongs to, or null for a normal game. */
  challengeWeek: string | null;
  /** The daily theme date label, or null for a non-daily game. */
  dailyDate: string | null;
  /** The "Beat my lineup" challenge ID, or null for a non-challenge game. */
  beatMyLineupId: string | null;
  /** Opened from a shared pool link or a replay (?try=1, ?replay=1): its pool may be one the player doesn't own. */
  fromLink: boolean;
  /** A guest's first draft (src/domain/draft/firstDraft): coached on the board, its result points onward. */
  firstDraft: boolean;
  /** The pool of players used in this draft (for challenge link creation). */
  draftPool: Player[] | null;
  startDraft: (
    category: CategoryId | string,
    challengeWeek?: string | null,
    starsOnly?: boolean,
    difficulty?: CpuDifficulty,
    scrubsOnly?: boolean,
    fromLink?: boolean,
    firstDraft?: boolean,
  ) => void;
  startDailyDraft: (dateLabel: string, themeId: string, pool: Player[]) => void;
  startChallengeDraft: (challengeId: string, category: string, pool: Player[]) => void;
  submitUserBid: (amount: number) => void;
  submitUserPass: () => void;
  advanceReveal: () => void;
  advanceFreeAward: () => void;
  placePick: (slotIndex: number) => void;
  finishDraftAndSimulate: (currentDraft?: DraftState | null) => SeriesResult | null;
  resetGame: () => void;
  /** Picks up the unfinished game saved on this page (after a refresh). False with none to pick up. */
  resumeDraft: () => boolean;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [category, setCategory] = useState<CategoryId | string | null>(null);
  const [draft, setDraftRaw] = useState<DraftState | null>(null);
  const draftRef = useRef<DraftState | null>(null);
  const setDraft = useCallback((v: DraftState | null | ((prev: DraftState | null) => DraftState | null)) => {
    setDraftRaw((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      draftRef.current = next;
      return next;
    });
  }, []);
  const [series, setSeries] = useState<SeriesResult | null>(null);
  const [challengeWeek, setChallengeWeek] = useState<string | null>(null);
  const [dailyDate, setDailyDate] = useState<string | null>(null);
  const [beatMyLineupId, setBeatMyLineupId] = useState<string | null>(null);
  const [fromLink, setFromLink] = useState(false);
  const [firstDraft, setFirstDraft] = useState(false);
  const [draftPool, setDraftPool] = useState<Player[] | null>(null);
  // The seed this game draws from after its pool (a Weekly Challenge try's own roll), kept for a resume.
  const [rollSeed, setRollSeed] = useState<string | null>(null);

  // Saved at every step, so a refresh picks the game up where it was (src/data/activeGame).
  const label = challengeWeek
    ? "the Weekly Challenge"
    : dailyDate
      ? "the Daily Draft"
      : beatMyLineupId
        ? "Beat My Lineup"
        : "Standard";
  useSaveActiveGame(category ? { mode: "cpu", label } : undefined, draft, {
    category,
    challengeWeek,
    dailyDate,
    beatMyLineupId,
    // The whole pool drafted from (a Beat My Lineup link is made from it).
    draftPool,
    // From a shared pool link or a replay: the server lets its pool through.
    fromLink,
    firstDraft,
    rollSeed,
  });

  const resumeDraft = useCallback((): boolean => {
    const saved = resumableGame("cpu");
    if (!saved) return false;
    const extra = (saved.extra ?? {}) as {
      category?: string | null;
      challengeWeek?: string | null;
      dailyDate?: string | null;
      beatMyLineupId?: string | null;
      draftPool?: Player[] | null;
      fromLink?: boolean;
      firstDraft?: boolean;
      rollSeed?: string | null;
    };
    seedBrowserGame(extra.rollSeed ?? (extra.challengeWeek ? challengeSeed(extra.challengeWeek) : null));
    setRollSeed(extra.rollSeed ?? null);
    setCategory(extra.category ?? saved.draft.category);
    setChallengeWeek(extra.challengeWeek ?? null);
    setDailyDate(extra.dailyDate ?? null);
    setBeatMyLineupId(extra.beatMyLineupId ?? null);
    setDraftPool(extra.draftPool ?? saved.draft.pool);
    setFromLink(extra.fromLink === true);
    setFirstDraft(extra.firstDraft === true);
    setSeries(null);
    setDraft(saved.draft);
    return true;
  }, [setDraft]);

  const startDraft = useCallback(
    (
      cat: CategoryId | string,
      week: string | null = null,
      starsOnly = false,
      difficulty: CpuDifficulty = "starter",
      scrubsOnly = false,
      link = false,
      first = false,
    ) => {
      seedBrowserGame(week ? challengeSeed(week) : null);
      setChallengeWeek(week);
      setFromLink(link);
      setFirstDraft(first);
      setDailyDate(null);
      setBeatMyLineupId(null);
      setCategory(cat);
      setSeries(null);
      let pool = getPool(cat);
      if (starsOnly) pool = pool.filter((p) => p.rating >= 80);
      else if (scrubsOnly) pool = pool.filter((p) => p.rating < 80);
      let d = createDraft(cat, pool);
      d.difficulty = difficulty;
      // A Weekly Challenge try on the new rules: the week's ten players (drawn above, the same for everyone), then
      // its own roll for their order, the CPU's bids and the series (src/domain/progression/boardLevels
      // challengeFreshRolls).
      const roll = week && challengeFreshRolls(week) ? `${challengeSeed(week)}#${crypto.randomUUID()}` : null;
      if (roll) {
        seedBrowserGame(roll);
        d = reshuffled(d);
      }
      setRollSeed(roll);
      setDraftPool(d.pool);
      setDraft(d);
    },
    [setDraft],
  );

  const startDailyDraft = useCallback(
    (dateLabel: string, themeId: string, pool: Player[]) => {
      seedBrowserGame(null);
      setChallengeWeek(null);
      setDailyDate(dateLabel);
      setBeatMyLineupId(null);
      setFromLink(false);
      setFirstDraft(false);
      setCategory(themeId);
      setSeries(null);
      setDraftPool(pool);
      setRollSeed(null);
      setDraft(createDraftFromPool(themeId, pool, ["user"], false, dailyCpu(dateLabel)));
    },
    [setDraft],
  );

  const startChallengeDraft = useCallback(
    (challengeId: string, category: string, pool: Player[]) => {
      seedBrowserGame(null);
      setChallengeWeek(null);
      setDailyDate(null);
      setBeatMyLineupId(challengeId);
      setRollSeed(null);
      setFromLink(false);
      setFirstDraft(false);
      setCategory(category);
      setSeries(null);
      setDraftPool(pool);
      setDraft(createDraftFromPool(category, pool, ["user"], true));
    },
    [setDraft],
  );

  const submitUserBid = useCallback(
    (amount: number) => {
      setDraft((prev) => (prev ? submitUserAction(prev, { passed: false, amount }) : prev));
    },
    [setDraft],
  );

  const submitUserPass = useCallback(() => {
    setDraft((prev) => (prev ? submitUserAction(prev, { passed: true }) : prev));
  }, [setDraft]);

  const advanceReveal = useCallback(() => {
    setDraft((prev) => (prev ? advanceAfterReveal(prev) : prev));
  }, [setDraft]);

  const advanceFreeAward = useCallback(() => {
    setDraft((prev) => (prev ? awardNextFreePlayer(prev) : prev));
  }, [setDraft]);

  const placePick = useCallback(
    (slotIndex: number) => {
      setDraft((prev) => (prev ? placeUserPick(prev, slotIndex) : prev));
    },
    [setDraft],
  );

  const finishDraftAndSimulate = useCallback((currentDraft?: DraftState | null): SeriesResult | null => {
    // Accept the draft directly from the caller so there's no ref/state timing issue.
    const d = currentDraft ?? draftRef.current;
    if (!d) return null;
    const result = simulateSeries(d.userRoster, d.cpuRoster, d.category);
    setSeries(result);
    return result;
  }, []);

  const resetGame = useCallback(() => {
    seedBrowserGame(null);
    setChallengeWeek(null);
    setDailyDate(null);
    setBeatMyLineupId(null);
    setFromLink(false);
    setFirstDraft(false);
    setDraftPool(null);
    setCategory(null);
    setDraft(null);
    setSeries(null);
  }, [setDraft]);

  return (
    <GameContext.Provider
      value={{
        players: [],
        category,
        draft,
        series,
        challengeWeek,
        dailyDate,
        beatMyLineupId,
        fromLink,
        firstDraft,
        draftPool,
        startDraft,
        startDailyDraft,
        startChallengeDraft,
        submitUserBid,
        submitUserPass,
        advanceReveal,
        advanceFreeAward,
        placePick,
        finishDraftAndSimulate,
        resetGame,
        resumeDraft,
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
