"use client";

import { useCallback, useEffect, useState } from "react";
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  canUserBid,
  cpuNominationFor,
  nominate as nominatePlayer,
  placeUserPick,
  submitUserAction,
  type BidAction,
  type DraftState,
} from "@/domain/draft/draft";

/**
 * How a draft takes a step: your bid or pass against the CPU's, and each step
 * that needs no one. A mode that seeds every step itself (Rescue Job, so the
 * server can replay it) passes its own; it must be a stable object.
 */
export interface DraftSteps {
  act: (draft: DraftState, action: BidAction) => DraftState;
  advance: (draft: DraftState) => DraftState;
}

const SHARED_STEPS: DraftSteps = {
  act: submitUserAction,
  advance: (d) => (d.phase === "auto-awarding" ? awardNextFreePlayer(d) : advanceAfterReveal(d)),
};

// Same pacing as the standard draft page (app/draft/page.tsx).
const REVEAL_MS = 1700;
const COIN_FLIP_MS = 3200;
const FREE_AWARD_MS = 1600;
const CPU_NOMINATE_MS = 1100;

/**
 * Runs a CPU draft for an alternative mode on the shared engine: bid / pass
 * actions, the reveal and coin-flip pauses, free end-of-draft transfers, the
 * win/loss sounds, and the automatic $0 bid once you're out of money.
 * Pair it with <DraftBoard>.
 */
export function useModeDraft(initial: DraftState | null | (() => DraftState | null), steps: DraftSteps = SHARED_STEPS) {
  const [draft, setDraft] = useState<DraftState | null>(initial);

  const bid = useCallback(
    (amount: number) => {
      setDraft((d) => (d ? steps.act(d, { passed: false, amount }) : d));
    },
    [steps],
  );

  const pass = useCallback(() => {
    setDraft((d) => (d ? steps.act(d, { passed: true }) : d));
  }, [steps]);

  const place = useCallback((slotIndex: number) => {
    setDraft((d) => (d ? placeUserPick(d, slotIndex) : d));
  }, []);

  // Nomination mode: you put a player up; on its turn the CPU does, after a beat.
  const nominate = useCallback((playerId: number) => {
    setDraft((d) => (d ? nominatePlayer(d, "user", playerId) : d));
  }, []);
  const nominator = draft?.phase === "nominating" ? draft.nomination?.next : null;
  // Each move made so far (You Cut, I Choose's cuts add no history), so the CPU moves again after each one.
  const moves = (draft?.history.length ?? 0) + (draft?.cut?.teamA.length ?? 0);
  useEffect(() => {
    if (nominator !== "cpu") return;
    const t = setTimeout(() => {
      setDraft((d) => {
        if (!d || d.phase !== "nominating" || d.nomination?.next !== "cpu") return d;
        const pick = cpuNominationFor(d);
        return pick ? nominatePlayer(d, "cpu", pick.id) : d;
      });
    }, CPU_NOMINATE_MS);
    return () => clearTimeout(t);
  }, [nominator, moves]);

  const phase = draft?.phase;
  const reveal = draft?.reveal;
  const autoAward = draft?.autoAward;

  useEffect(() => {
    if (phase !== "revealing" || !reveal) return;
    if (reveal.winner === "user") import("@/components/ui/sounds").then((s) => s.playBidWin()).catch(() => {});
    else if (reveal.winner === "cpu") import("@/components/ui/sounds").then((s) => s.playBidLoss()).catch(() => {});
    const t = setTimeout(
      () => setDraft((d) => (d?.phase === "revealing" ? steps.advance(d) : d)),
      reveal.coinFlip ? COIN_FLIP_MS : REVEAL_MS,
    );
    return () => clearTimeout(t);
  }, [phase, reveal, steps]);

  useEffect(() => {
    if (phase !== "auto-awarding") return;
    const t = setTimeout(() => setDraft((d) => (d?.phase === "auto-awarding" ? steps.advance(d) : d)), FREE_AWARD_MS);
    return () => clearTimeout(t);
  }, [phase, autoAward, steps]);

  // Out of money: no choice to make, so bid $0 automatically (an uncontested
  // player can still be won for free).
  // (Pick Auction bids for the next pick with nobody up: a round is its history length.)
  const currentPlayer = draft?.currentPlayer ?? null;
  const pickRound = draft?.pick ? draft.history.length : null;
  const eligible = draft ? canUserBid(draft) : true;
  useEffect(() => {
    if (phase === "bidding" && (currentPlayer || pickRound !== null) && !eligible) bid(0);
  }, [phase, currentPlayer, pickRound, eligible, bid]);

  return { draft, setDraft, bid, pass, place, nominate };
}
