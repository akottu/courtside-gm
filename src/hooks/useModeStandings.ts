"use client";

import { useCallback, useEffect, useState } from "react";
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

/** Your own standing per mode and player, kept like the standings (a row loads once, shows at once after). */
const mineCache = new Map<string, { at: number; mine: MyStanding | null }>();
const mineLoading = new Map<string, Promise<MyStanding | null>>();
const mineKey = (modeId: string, uid: string) => `my-standing:${modeId}:${uid}`;

/** Your standing in a mode: from the cache if fresh, else loaded once at a time (also used to load it ahead). */
export function loadMyStanding(modeId: string, uid: string): Promise<MyStanding | null> {
  const key = mineKey(modeId, uid);
  const hit = mineCache.get(key);
  if (hit && Date.now() - hit.at < STANDINGS_FRESH_MS) return Promise.resolve(hit.mine);
  const pending = mineLoading.get(key);
  if (pending) return pending;
  const p = fetchMyStanding(modeId, uid)
    .then((mine) => {
      mineCache.set(key, { at: Date.now(), mine });
      writeCached(key, mine);
      return mine;
    })
    .finally(() => mineLoading.delete(key));
  mineLoading.set(key, p);
  return p;
}

/**
 * The signed-in player's own standing in a rated mode (for below the top
 * five); null otherwise. Shows the last one known at once, with the board,
 * then the fresh one.
 */
export function useMyStanding(modeId: string | null): MyStanding | null {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const [mine, setMine] = useState<MyStanding | null>(null);
  useEffect(() => {
    if (!modeId || !uid) {
      setMine(null);
      return;
    }
    const key = mineKey(modeId, uid);
    setMine(mineCache.get(key)?.mine ?? readCached<MyStanding | null>(key) ?? null);
    let active = true;
    void loadMyStanding(modeId, uid).then((m) => {
      if (active) setMine(m);
    });
    return () => {
      active = false;
    };
  }, [modeId, uid]);
  return mine;
}

/**
 * Loads a mode's standings and your own row ahead (on hover), so both are
 * there on the tap.
 */
export function useLoadStandingsAhead(): (modeId: string) => void {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  return useCallback(
    (modeId: string) => {
      void loadStandings(modeId, true);
      if (uid) void loadMyStanding(modeId, uid);
    },
    [uid],
  );
}
