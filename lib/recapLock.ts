"use client";

/**
 * Holds a results screen's way out (Run it back, New pool, Home) while the
 * game is still being saved and its coins and rating are being worked out,
 * so nobody leaves before seeing them (or before they're paid).
 *
 * The save indicators hold it; ResultActions reads it.
 */
import { useEffect, useSyncExternalStore } from "react";

let holds = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** True while anything on the screen is still settling. */
export function useRecapBusy(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => holds > 0,
    () => false,
  );
}

/** Holds the screen's way out while `busy` is true (and lets go on unmount). */
export function useHoldRecap(busy: boolean): void {
  useEffect(() => {
    if (!busy) return;
    holds++;
    notify();
    return () => {
      holds--;
      notify();
    };
  }, [busy]);
}
