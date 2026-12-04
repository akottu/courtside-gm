/**
 * Steal: the standard 5-man draft, but when the other side wins a player at
 * auction you can take him off them: you pay what they paid plus half again
 * (rounded up, at least $1), they get their money back, and he joins your
 * roster. Each side has STEAL_COUNT steals a draft. A steal needs an open
 * roster spot and the money; a free transfer or a coin flip can't be stolen.
 *
 * The rules that move players live with the draft engine
 * (src/domain/draft/draft.ts: stealOfferAfter, decideSteal); this file holds
 * the numbers and shapes they share.
 */
import type { Player, Side } from "@/domain/types";

/** Steals each side gets in a draft. */
export const STEAL_COUNT = 2;
/** A steal costs what the winner paid times this (rounded up). */
export const STEAL_MARKUP = 1.5;
/**
 * The CPU steals when it would bid at least this share of the steal price on
 * the player right now (less than all of it: taking him also weakens you).
 */
export const STEAL_CPU_BAR = 0.8;

/** What taking a player who went for `paid` costs. */
export const stealPrice = (paid: number): number => Math.max(1, Math.ceil(paid * STEAL_MARKUP));

/** A steal on offer: the player just won, from whom, and at what price. */
export interface StealOffer {
  player: Player;
  from: Side;
  price: number;
}

/** A draft's steals: how many each side has left, the one on offer, and the last one made. */
export interface StealState {
  left: Record<Side, number>;
  offer: StealOffer | null;
  last: (StealOffer & { by: Side }) | null;
}

/** Steal's state at the start of a draft. */
export const freshSteals = (): StealState => ({
  left: { user: STEAL_COUNT, cpu: STEAL_COUNT },
  offer: null,
  last: null,
});
