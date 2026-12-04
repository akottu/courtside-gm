/**
 * Steal drafts for tests/unit/draft/steal*.test.ts and the Steal match tests:
 * a fresh standard draft with each side's steals, and the round that makes
 * an offer.
 */
import { advanceAfterReveal, resolveRound, type DraftState } from "@/domain/draft/draft";
import { freshSteals } from "@/domain/modes/steal";
import { withSeed } from "@/domain/rng";
import { bid, freshDraft } from "./coreCpu";

/** A fresh Steal draft vs the CPU (the person plays "user"). */
export const stealDraft = (seed: string, extra: Partial<DraftState> = {}): DraftState => ({
  ...freshDraft(seed),
  steal: freshSteals(),
  ...extra,
});

/** The first player goes to `winner` for $`paid` (the other side bids $1), and the reveal plays out. */
export function wonBy(s: DraftState, winner: "user" | "cpu", paid: number): DraftState {
  return withSeed(`${s.category}:won`, () => {
    const revealed = winner === "user" ? resolveRound(s, bid(paid), bid(1)) : resolveRound(s, bid(1), bid(paid));
    return advanceAfterReveal(revealed);
  });
}
