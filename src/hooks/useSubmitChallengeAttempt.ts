"use client";

import { useEffect, useRef, useState } from "react";
import { submitAttempt } from "@/data/lineupChallenges";
import { guestName } from "@/data/challengeStorage";
import type { ChallengeDraftInput } from "@/domain/pvp/lineupChallenge";

/**
 * Saves a finished challenge draft as a try, once, as soon as there's a result: signed in or as a guest (with the
 * name they gave). `status` says whether it's on the board; a refusal (already taken, the board full) says why.
 */
export function useSubmitChallengeAttempt(challengeId: string | null, draft: ChallengeDraftInput | null) {
  const [status, setStatus] = useState<{ state: "idle" | "saving" | "saved" } | { state: "failed"; error: string }>({
    state: "idle",
  });
  const sent = useRef(false);
  useEffect(() => {
    if (!challengeId || !draft || sent.current) return;
    sent.current = true;
    setStatus({ state: "saving" });
    void submitAttempt(challengeId, draft, guestName()).then((r) =>
      setStatus(r.ok ? { state: "saved" } : { state: "failed", error: r.error }),
    );
  }, [challengeId, draft]);
  return status;
}
