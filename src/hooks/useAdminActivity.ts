"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAdminActivity } from "@/data/adminActivity";
import { useOnReturn } from "./useOnReturn";
import type { ActivityGame, ModeFilter } from "@/domain/site/activityFeed";
import type { Audience } from "@/domain/site/analyticsReport";

export interface AdminActivityState {
  games: ActivityGame[];
  today: { people: number; ai: number; drafts: number } | null;
  loading: boolean;
  error: string | null;
  /** More games older than these. */
  hasMore: boolean;
  loadMore: () => void;
  reload: () => void;
}

/** Every saved game for the filters, newest first, a page at a time (admins only). */
export function useAdminActivity(who: Audience, mode: ModeFilter, enabled: boolean): AdminActivityState {
  const [games, setGames] = useState<ActivityGame[]>([]);
  const [today, setToday] = useState<AdminActivityState["today"]>(null);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Bumped on every new filter, so a page for the old filters is dropped.
  const generation = useRef(0);

  const load = useCallback(
    (before: string | null) => {
      const gen = generation.current;
      setLoading(true);
      setError(null);
      fetchAdminActivity(who, mode, before).then(
        (page) => {
          if (gen !== generation.current) return;
          setGames((g) => (before ? [...g, ...page.games] : page.games));
          setToday(page.today);
          setNext(page.next);
          setLoading(false);
        },
        (err: unknown) => {
          if (gen !== generation.current) return;
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        },
      );
    },
    [who, mode],
  );

  useEffect(() => {
    generation.current++;
    setGames([]);
    setNext(null);
    if (enabled) load(null);
  }, [enabled, load, attempt]);

  // Back on a page left open: start again from the newest games.
  useOnReturn(() => setAttempt((n) => n + 1));

  return {
    games,
    today,
    loading,
    error,
    hasMore: next !== null,
    loadMore: useCallback(() => {
      if (next && !loading) load(next);
    }, [next, loading, load]),
    reload: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
