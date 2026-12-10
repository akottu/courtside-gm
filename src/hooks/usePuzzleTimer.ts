"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Seconds a daily puzzle has taken, ticking each second from `startedAt`
 * (usePuzzleStart) until `done`, then held at the finish. Null without a
 * start, or when the page opened on a finished try (its time is on the board).
 */
export function usePuzzleTimer(startedAt: number | null, done: boolean): number | null {
  const [now, setNow] = useState(() => Date.now());
  const stoppedAt = useRef<number | null>(null);
  const doneAtStart = useRef(done);
  if (done && stoppedAt.current === null) stoppedAt.current = Date.now();
  if (!done) stoppedAt.current = null;

  useEffect(() => {
    if (done || startedAt === null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [done, startedAt]);

  if (startedAt === null || doneAtStart.current) return null;
  return Math.max(0, Math.floor(((stoppedAt.current ?? now) - startedAt) / 1000));
}
