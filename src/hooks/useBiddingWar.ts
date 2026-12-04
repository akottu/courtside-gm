"use client";

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { DraftState } from "@/domain/draft/draft";
import { cpuWarMove, startWar, WAR_CPU_MS, WAR_SECONDS, warDrop, warRaise } from "@/domain/modes/biddingWar";

/**
 * Runs Bidding War's open auction on top of useModeDraft: opens it for each
 * player who comes up, makes the CPU's raise after a beat, and drops you when
 * your clock runs out. Returns your two moves and when your clock ends.
 */
export function useBiddingWar(
  draft: DraftState | null,
  setDraft: Dispatch<SetStateAction<DraftState | null>>,
): { raise: () => void; drop: () => void; deadline: number | null } {
  const phase = draft?.phase;
  const war = draft?.war ?? null;

  // A new player up: open his auction.
  useEffect(() => {
    if (phase === "bidding" && !war) setDraft((d) => (d ? startWar(d) : d));
  }, [phase, war, setDraft]);

  // The CPU's turn: it raises or drops after a beat.
  const cpuTurn = war?.turn === "cpu";
  const key = war ? `${war.playerId}-${war.price}-${war.turn}` : null;
  useEffect(() => {
    if (!cpuTurn) return;
    const t = setTimeout(() => setDraft((d) => (d ? cpuWarMove(d) : d)), WAR_CPU_MS);
    return () => clearTimeout(t);
  }, [cpuTurn, key, setDraft]);

  // Your turn: the clock starts; run out and you drop.
  const [deadline, setDeadline] = useState<number | null>(null);
  const myTurn = war?.turn === "user" && !war.out.user;
  useEffect(() => {
    if (!myTurn) {
      setDeadline(null);
      return;
    }
    setDeadline(Date.now() + WAR_SECONDS * 1000);
    const t = setTimeout(() => setDraft((d) => (d ? warDrop(d, "user") : d)), WAR_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [myTurn, key, setDraft]);

  const raise = useCallback(() => setDraft((d) => (d ? warRaise(d, "user") : d)), [setDraft]);
  const drop = useCallback(() => setDraft((d) => (d ? warDrop(d, "user") : d)), [setDraft]);
  return { raise, drop, deadline };
}
