"use client";

import { useEffect, useState } from "react";
import { fetchModeLeaderboard, fetchMyStanding, type ModeLeaderRow, type MyStanding } from "@/data/modeStandings";
import { useAuth } from "./AuthContext";
import { readCached, writeCached } from "./useCachedState";

export type { ModeLeaderRow, MyStanding };

/**
 * Standings, kept for this visit and remembered in the browser: a mode's
 * board shows at once (last visit's, if that's all there is), and loads
 * again behind it. Hovering a tile loads its board ahead of the tap.
 */
const STANDINGS_FRESH_MS = 3 * 60_000;
const standingsCache = new Map<string, { at: number; rows: ModeLeaderRow[] }>();
const standingsLoading = new Map<string, Promise<ModeLeaderRow[]>>();
export function cachedStandings(modeId: string): ModeLeaderRow[] | null {
  const hit = standingsCache.get(modeId);
  if (hit) return hit.rows;
  return typeof window !== "undefined" ? (readCached<ModeLeaderRow[]>(`standings:${modeId}`) ?? null) : null;
}

/** A mode's standings: from the cache if fresh (or if `ahead` and any are cached), else loaded once at a time. */
export function loadStandings(modeId: string, ahead = false): Promise<ModeLeaderRow[]> {
  const hit = standingsCache.get(modeId);
  if (hit && (ahead || Date.now() - hit.at < STANDINGS_FRESH_MS)) return Promise.resolve(hit.rows);
  const pending = standingsLoading.get(modeId);
  if (pending) return pending;
  const p = fetchModeLeaderboard(modeId)
    .then((rows) => {
      standingsCache.set(modeId, { at: Date.now(), rows });
      writeCached(`standings:${modeId}`, rows);
      return rows;
    })
    .finally(() => standingsLoading.delete(modeId));
  standingsLoading.set(modeId, p);
  return p;
}

/** A mode's standings: the cached ones at once, then fresh ones. Null mode: none. */
export function useModeStandings(modeId: string | null): { rows: ModeLeaderRow[] | null; loading: boolean } {
  const [rows, setRows] = useState<ModeLeaderRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!modeId) return;
    let active = true;
    const cached = cachedStandings(modeId);
    setRows(cached);
    setLoading(!cached);
    void loadStandings(modeId).then((r) => {
      if (!active) return;
      setRows(r);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [modeId]);
  return { rows, loading };
}

/** The signed-in player's own standing in a rated mode (for below the top five); null otherwise. */
export function useMyStanding(modeId: string | null): MyStanding | null {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const [mine, setMine] = useState<MyStanding | null>(null);
  useEffect(() => {
    setMine(null);
    if (!modeId || !uid) return;
    let active = true;
    void fetchMyStanding(modeId, uid).then((m) => {
      if (active) setMine(m);
    });
    return () => {
      active = false;
    };
  }, [modeId, uid]);
  return mine;
}
