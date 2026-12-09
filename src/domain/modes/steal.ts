/**
 * Steal: the standard 5-man draft, but when the other side wins a player at
 * auction you can take him off them for nothing. He joins your roster, and
 * what they paid is gone: they don't get it back. So a star bought dear is a
 * star they can lose, money and all. Each side has STEAL_COUNT steals a
 * draft. A steal needs an open roster spot; a free transfer or a coin flip
 * can't be stolen.
 *
 * (Until 2026-12-08 a steal cost the price plus half and refunded the
 * winner; an offer made then still settles that way.)
 *
 * The rules that move players live with the draft engine
 * (src/domain/draft/draft.ts: stealOfferAfter, decideSteal); this file holds
 * the numbers and shapes they share.
 */
import type { Player, Side } from "@/domain/types";

/** Steals each side gets in a draft. */
export const STEAL_COUNT = 2;
/**
 * The CPU steals when what he's worth to it (what it would bid on him now)
 * plus what the other side loses (what they paid) comes to at least this.
 */
export const STEAL_CPU_VALUE = 10;

/** A steal on offer: the player just won, from whom, and what they paid (lost if he's stolen). */
export interface StealOffer {
  player: Player;
  from: Side;
  /** What the winner paid for him. */
  paid: number;
  /** What the thief pays: 0. (Offers made before 2026-12-08: the old price, and the winner was refunded.) */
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
