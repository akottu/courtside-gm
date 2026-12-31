"use client";

import { MODE_WEEK_TRIES_PER_DAY } from "@/domain/progression/modeOfTheWeek";
import Coins from "@/components/ui/Coins";
import { useHoldRecap } from "@/hooks/recapLock";
import RatingResult from "./RatingResult";
import type { CpuRatingResult, RunSeries } from "@/domain/cpu/cpuRating";
import { postAsUser } from "@/data/getAccessToken";
import DailyCapNote from "./DailyCapNote";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";
import { saveModeGame, type ModeSaveParams } from "@/data/modeSave";
import { supabase } from "@/data/supabase";
import { saveLastSetup } from "@/data/lastSetup";
import { parseDifficulty } from "@/domain/cpu/cpu";
import type { ModeWeekRun } from "@/hooks/useModeOfTheWeek";

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface ModeSaveIndicatorProps {
  /** Pre-built save params (the server saves it as the signed-in player). */
  params: ModeSaveParams;
  /** The CPU level (for its rating; coins are the same at every level). */
  difficulty?: string;
  /** Playoff Run vs CPUs: each series played, for its rating. */
  run?: RunSeries[];
  /** A run's round this game was (Gauntlet levels, Cinderella's title, Survivor milestones; checked on the server). */
  gauntletRound?: number;
  /** Weekly Mode: the try this game is (its token puts it on the day's board). */
  modeWeek?: ModeWeekRun | null;
}

/**
 * Lightweight save indicator for the new game modes (Blacktop, Full GM, etc.).
 * Saves the game, awards coins, and shows the result — same UX as the standard
 * GameSaveIndicator but without challenge/mission/streak logic.
 */
export default function ModeSaveIndicator({
  params,
  difficulty,
  run,
  gauntletRound,
  modeWeek,
}: ModeSaveIndicatorProps) {
  const { enabled, loading, user, signInWithGoogle } = useAuth();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [coinsEarned, setCoinsEarned] = useState<{
    total: number;
    breakdown: { label: string; amount: number }[];
    /** The daily coin limit took some or all of this game's coins. */
    capped: boolean;
  } | null>(null);
  const [rating, setRating] = useState<CpuRatingResult | null>(null);
  // Weekly Mode: whether this game became the ranked try (null until the server says).
  const [counted, setCounted] = useState<boolean | null>(null);

  const paramsRef = useRef(params);
  paramsRef.current = params;
  const diffRef = useRef(difficulty);
  diffRef.current = difficulty;
  const runRef = useRef(run);
  runRef.current = run;
  const roundRef = useRef(gauntletRound);
  roundRef.current = gauntletRound;
  const weekTokenRef = useRef(modeWeek?.token ?? null);
  weekTokenRef.current = modeWeek?.token ?? null;

  // The home page's Play button repeats this set-up.
  useEffect(() => {
    saveLastSetup({ mode: params.mode, category: params.category, difficulty: parseDifficulty(difficulty, "starter") });
    // Once per finished game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = useCallback(async () => {
    if (!supabase) return;
    setStatus("saving");
    setMessage(null);

    const p = paramsRef.current;
    const result = await saveModeGame(p);

    if (result.ok) {
      // Coins and the daily streak are decided on the server; "saved" waits for them.
      void postAsUser<{
        total: number;
        breakdown: { label: string; amount: number }[];
        capped?: boolean;
        rating?: CpuRatingResult | null;
        modeWeek?: boolean;
      }>("/api/games/rewards", {
        gameId: result.id,
        flow: "mode",
        difficulty: diffRef.current,
        ...(runRef.current ? { run: runRef.current } : {}),
        ...(roundRef.current ? { gauntletRound: roundRef.current } : {}),
        ...(weekTokenRef.current ? { modeWeekToken: weekTokenRef.current } : {}),
      }).then((r) => {
        if (r.ok) {
          setCoinsEarned({ total: r.total, breakdown: r.breakdown, capped: r.capped === true });
          setRating(r.rating ?? null);
          setCounted(r.modeWeek ?? null);
        }
        setStatus("saved");
      });
    } else {
      setStatus("error");
      setMessage(result.error);
    }
  }, []);

  const savedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase || loading || !user) return;
    if (savedFor.current === user.id) return;
    savedFor.current = user.id;
    void save();
  }, [loading, user, save]);

  // The way out of the recap waits until the game, its coins and its rating are all in.
  useHoldRecap(enabled && (loading || (!!user && (status === "idle" || status === "saving"))));

  const retry = useCallback(() => {
    if (user) void save();
  }, [user, save]);

  if (!enabled) return null;

  const base = "flex flex-wrap items-center justify-center gap-2 text-center text-xs";

  if (loading) {
    return <div className={`${base} text-neutral-600`}>Checking your account&hellip;</div>;
  }

  if (!user) {
    return (
      <div className={`${base} text-neutral-500`}>
        <span>Sign in to save your games</span>
        <button
          onClick={() => void signInWithGoogle()}
          className="rounded-full border border-neutral-700 px-3 py-1 font-semibold text-neutral-300 transition hover:border-brand-500 hover:text-brand-400"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (status === "saving" || status === "idle") {
    return <div className={`${base} text-neutral-500`}>Saving game and adding up your coins&hellip;</div>;
  }

  if (status === "error") {
    return (
      <div className={`${base} text-red-400`}>
        <span>Couldn&rsquo;t save this game{message ? `: ${message}` : ""}</span>
        <button
          onClick={retry}
          className="rounded-full border border-red-500/40 px-3 py-1 font-semibold text-red-300 transition hover:border-red-400 hover:text-red-200"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 text-center text-xs">
      <div className={`${base} text-emerald-400`}>
        <span>&#10003; Game saved</span>
        <Link
          href="/profile"
          className="font-semibold text-neutral-400 underline-offset-2 transition hover:text-brand-400 hover:underline"
        >
          View profile
        </Link>
      </div>
      {coinsEarned && coinsEarned.total > 0 && (
        <div className="flex items-center gap-1.5 text-brand-400">
          <Coins amount={coinsEarned.total} plus className="text-sm" />
          {coinsEarned.breakdown.length > 1 && (
            <span className="text-3xs text-neutral-500">
              ({coinsEarned.breakdown.map((b) => `${b.label} +${b.amount}`).join(", ")})
            </span>
          )}
        </div>
      )}
      {coinsEarned?.capped && <DailyCapNote />}
      {rating && <RatingResult rating={rating} />}
      {modeWeek && (
        <p className="text-neutral-400">
          {counted
            ? "Your Weekly Mode game is in: your best one today is on the board. See where you stand on the home page."
            : `Practice run: this game isn't on today's board (there are ${MODE_WEEK_TRIES_PER_DAY} tries a day).`}
        </p>
      )}
    </div>
  );
}
