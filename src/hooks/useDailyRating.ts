"use client";

import { useCallback, useRef, useState } from "react";
import type { RatedOutcome } from "@/data/dailyRatings";

export type { RatedOutcome };

/** A rated try on its way to the server, and how it went. */
export type RatedAttemptState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "done"; outcome: RatedOutcome }
  | { status: "failed"; error: string };

/**
 * Sends a daily puzzle's try to be rated, once per page (a second send would
 * only be told it isn't the first try), and keeps how it went.
 */
export function useDailyRating() {
  const [state, setState] = useState<RatedAttemptState>({ status: "idle" });
  const sent = useRef(false);
  const send = useCallback(
    async (request: () => Promise<({ ok: true } & { rating: RatedOutcome }) | { ok: false; error: string }>) => {
      if (sent.current) return;
      sent.current = true;
      setState({ status: "sending" });
      const res = await request();
      setState(res.ok ? { status: "done", outcome: res.rating } : { status: "failed", error: res.error });
    },
    [],
  );
  /** Ready for another puzzle's try. */
  const reset = useCallback(() => {
    sent.current = false;
    setState({ status: "idle" });
  }, []);
  return { state, send, reset };
}
