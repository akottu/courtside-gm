"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { buildGameRecord, saveGameRecord } from "@/lib/gameRecords";
import { supabase } from "@/lib/supabase";
import type { HistoryEntry } from "@/lib/draft";
import type { SeriesResult } from "@/lib/simulation";
import type { CategoryId, Roster } from "@/lib/types";
import type { RecapSource } from "@/lib/useSeriesRecap";

interface GameSaveIndicatorProps {
  category: CategoryId;
  userRoster: Roster;
  cpuRoster: Roster;
  history: HistoryEntry[];
  series: SeriesResult;
  recapText: string;
  recapSource: RecapSource;
  /** Saving holds until the recap is final, so we store what's on screen. */
  recapSettled: boolean;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Saves the completed game as soon as the results screen mounts, for signed-in
 * users only, and reports what happened. There's no save button by design —
 * finishing the series is the save.
 */
export default function GameSaveIndicator(props: GameSaveIndicatorProps) {
  const { enabled, loading, user, signInWithGoogle } = useAuth();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);

  // The payload is stable for the life of this screen but isn't referentially
  // stable across renders, so it's read through a ref to keep it out of the
  // effect's dependencies — this must run exactly once per completed game.
  const payloadRef = useRef(props);
  payloadRef.current = props;

  const save = useCallback(async (userId: string) => {
    if (!supabase) return;
    setStatus("saving");
    setMessage(null);
    const payload = payloadRef.current;
    const result = await saveGameRecord(
      supabase,
      buildGameRecord({
        userId,
        category: payload.category,
        userRoster: payload.userRoster,
        cpuRoster: payload.cpuRoster,
        history: payload.history,
        series: payload.series,
        recapText: payload.recapText,
        recapSource: payload.recapSource,
      })
    );
    if (result.ok) {
      setStatus("saved");
    } else {
      setStatus("error");
      setMessage(result.error);
    }
  }, []);

  // Set before the first await so a double-invoked effect (React strict mode
  // in development) can't insert the same game twice.
  const savedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase || loading || !user) return;
    // Hold until the AI recap attempt has resolved — otherwise we'd store the
    // template recap while the screen goes on to show the AI one.
    if (!props.recapSettled) return;
    if (savedFor.current === user.id) return;
    savedFor.current = user.id;
    void save(user.id);
  }, [loading, user, save, props.recapSettled]);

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
    return <div className={`${base} text-neutral-500`}>Saving game&hellip;</div>;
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
    <div className={`${base} text-emerald-400`}>
      <span>&#10003; Game saved to your profile</span>
      <Link href="/profile" className="font-semibold text-neutral-400 underline-offset-2 transition hover:text-amber-400 hover:underline">
        View profile
      </Link>
    </div>
  );
}
