"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * State that remembers its last value in this browser, so a card can show
 * what it showed last visit the moment the page appears, then swap in fresh
 * data when its request comes back. `undefined` means "nothing yet" (show a
 * skeleton). The remembered value is read before the first paint, so there's
 * no flash of an empty card. A new key (a new day, another user) starts empty.
 *
 * Only for things that are fine to show slightly old for a moment (counts,
 * standings, featured GM). Anything acted on is checked by the server anyway.
 */
export const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const PREFIX = "cgm-cache:";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function readCached<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const { at, v } = JSON.parse(raw) as { at: number; v: T };
    return Date.now() - at < MAX_AGE_MS ? v : undefined;
  } catch {
    return undefined;
  }
}

export function writeCached<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), v: value }));
  } catch {
    /* storage full or blocked: it's only a head start */
  }
}

export function useCachedState<T>(key: string | null): [T | undefined, (value: T) => void] {
  const [value, setValue] = useState<T | undefined>(undefined);
  const keyRef = useRef(key);
  useIsoLayoutEffect(() => {
    keyRef.current = key;
    setValue(key ? readCached<T>(key) : undefined);
  }, [key]);
  const set = useCallback((v: T) => {
    setValue(v);
    if (keyRef.current) writeCached(keyRef.current, v);
  }, []);
  return [value, set];
}
