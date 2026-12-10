"use client";

import { useCallback, useEffect, useState } from "react";
import { buyMode, fetchModeStatuses } from "@/data/modes";
import { isModeOpen, type ModeStatus } from "@/domain/progression/modeUnlocks";
import { useAuth } from "./AuthContext";
import { useCoins } from "./useCoins";

// Shared across the page, so every lock shows the same answer; each mount refreshes it.
let cache: { userId: string; modes: ModeStatus[] } | null = null;
const listeners = new Set<() => void>();
const publish = (userId: string, modes: ModeStatus[]) => {
  cache = { userId, modes };
  listeners.forEach((l) => l());
};

export interface ModeStatusState {
  /** Null while loading, and for signed-out visitors (who can try every mode). */
  modes: ModeStatus[] | null;
  loading: boolean;
  /** Whether a mode is open to this player (always, signed out or still loading). */
  isOpen: (id: string) => boolean;
  /** Buys a mode; resolves to an error message, or null when it worked. */
  buy: (id: string) => Promise<string | null>;
  refresh: () => void;
}

/** The player's open and locked modes (src/domain/progression/modeUnlocks). */
export function useModeStatuses(): ModeStatusState {
  const { user, loading: authLoading } = useAuth();
  const { refresh: refreshCoins } = useCoins();
  const uid = user?.id ?? null;
  const [, rerender] = useState(0);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const l = () => rerender((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!uid) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchModeStatuses().then(
      (modes) => {
        if (cancelled) return;
        if (modes) publish(uid, modes);
        setLoading(false);
      },
      (err: unknown) => {
        if (cancelled) return;
        console.warn("[modes]", err);
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [uid, authLoading, attempt]);

  const modes = uid && cache?.userId === uid ? cache.modes : null;
  const buy = useCallback(
    async (id: string) => {
      const res = await buyMode(id);
      if (!res.ok) return res.error;
      refreshCoins();
      setAttempt((n) => n + 1);
      return null;
    },
    [refreshCoins],
  );
  return {
    modes,
    loading: authLoading || (Boolean(uid) && loading && !modes),
    isOpen: (id) => !modes || isModeOpen(modes, id),
    buy,
    refresh: useCallback(() => setAttempt((n) => n + 1), []),
  };
}

/**
 * The player's modes as last loaded on this page visit (New game, the Shop),
 * without loading them again: null until something has. For light touches,
 * such as the results screen's "you can unlock…" line, that shouldn't cost a
 * request of their own.
 */
export function useKnownModeStatuses(): ModeStatus[] | null {
  const { user } = useAuth();
  const [, rerender] = useState(0);
  useEffect(() => {
    const l = () => rerender((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const uid = user?.id ?? null;
  return uid && cache?.userId === uid ? cache.modes : null;
}
