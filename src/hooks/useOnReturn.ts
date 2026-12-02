"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `fn` when the page comes back into view after at least `minAwayMs`
 * hidden (another tab, the phone locked, the browser restoring an old tab),
 * so a page left open shows today's data rather than whatever it loaded then.
 */
export function useOnReturn(fn: () => void, minAwayMs = 30_000) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt !== null && Date.now() - hiddenAt >= minAwayMs) {
        hiddenAt = null;
        latest.current();
      }
    };
    // A page restored from the back/forward cache never fired "hidden" here.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) latest.current();
    };
    document.addEventListener("visibilitychange", onChange);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      window.removeEventListener("pageshow", onShow);
    };
  }, [minAwayMs]);
}
