"use client";

import { useHoldRecap } from "@/hooks/recapLock";
import RatingResult from "./RatingResult";
import type { CpuRatingResult, RunSeries } from "@/domain/cpu/cpuRating";
import { postAsUser } from "@/data/getAccessToken";
import Icon from "@/components/ui/Icon";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";
import { saveModeGame, type ModeSaveParams } from "@/data/modeSave";
import { supabase } from "@/data/supabase";
import { saveLastSetup } from "@/data/lastSetup";
import { parseDifficulty } from "@/domain/cpu/cpu";

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface ModeSaveIndicatorProps {
  /** Pre-built save params (minus userId, which we pull from auth). */
  params: Omit<ModeSaveParams, "userId">;
  /** The CPU level (for its rating; coins are the same at every level). */
  difficulty?: string;
  /** Playoff Run vs CPUs: each series played, for its rating. */
  run?: RunSeries[];
  /** Gauntlet: the round this game was (for the level-cleared bonus, checked on the server). */
  gauntletRound?: number;
}

/**
 * Lightweight save indicator for the new game modes (Blacktop, Full GM, etc.).
 * Saves the game, awards coins, and shows the result — same UX as the standard
 * GameSaveIndicator but without challenge/mission/tournament/streak logic.
 */
export default function ModeSaveIndicator({ params, difficulty, run, gauntletRound }: ModeSaveIndicatorProps) {
  const { enabled, loading, user, signInWithGoogle } = useAuth();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [coinsEarned, setCoinsEarned] = useState<{
    total: number;
    breakdown: { label: string; amount: number }[];
  } | null>(null);
  const [rating, setRating] = useState<CpuRatingResult | null>(null);

  const paramsRef = useRef(params);
  paramsRef.current = params;
  const diffRef = useRef(difficulty);
  diffRef.current = difficulty;
  const runRef = useRef(run);
  runRef.current = run;
  const roundRef = useRef(gauntletRound);
  roundRef.current = gauntletRound;

  // The home page's Play button repeats this set-up.
  useEffect(() => {
    saveLastSetup({ mode: params.mode, category: params.category, difficulty: parseDifficulty(difficulty, "starter") });
    // Once per finished game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = useCallback(async (userId: string) => {
    if (!supabase) return;
    setStatus("saving");
    setMessage(null);

    const p = paramsRef.current;
    const result = await saveModeGame(supabase, { ...p, userId });

    if (result.ok) {
      // Coins and the daily streak are decided on the server; "saved" waits for them.
      void postAsUser<{
        total: number;
        breakdown: { label: string; amount: number }[];
        rating?: CpuRatingResult | null;
      }>("/api/games/rewards", {
        gameId: result.id,
        flow: "mode",
        difficulty: diffRef.current,
        ...(runRef.current ? { run: runRef.current } : {}),
        ...(roundRef.current ? { gauntletRound: roundRef.current } : {}),
      }).then((r) => {
        if (r.ok) {
          setCoinsEarned({ total: r.total, breakdown: r.breakdown });
          setRating(r.rating ?? null);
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
    void save(user.id);
  }, [loading, user, save]);

  // The way out of the recap waits until the game, its coins and its rating are all in.
  useHoldRecap(enabled && (loading || (!!user && (status === "idle" || status === "saving"))));

  const retry = useCallback(() => {
    if (user) void save(user.id);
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
          className="rounded-full border border-neutral-700 px-3 py-1 font-semibold text-neutral-300 transition hover:border-amber-500 hover:text-amber-400"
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
          className="font-semibold text-neutral-400 underline-offset-2 transition hover:text-amber-400 hover:underline"
        >
          View profile
        </Link>
      </div>
      {coinsEarned && coinsEarned.total > 0 && (
        <div className="flex items-center gap-1.5 text-amber-400">
          <span className="text-sm font-bold">+{coinsEarned.total}</span>
          <Icon name="toll" className="text-[11px] text-amber-400/60" />
          {coinsEarned.breakdown.length > 1 && (
            <span className="text-[10px] text-neutral-500">
              ({coinsEarned.breakdown.map((b) => `${b.label} +${b.amount}`).join(", ")})
            </span>
          )}
        </div>
      )}
      {rating && <RatingResult rating={rating} />}
    </div>
  );
}
