/**
 * Mulligan: the standard 5-man, $25 blind-bid draft, but each side gets one
 * mulligan. Right after losing a player you bid on, you can call it: the sale
 * is cancelled, the winner gets their money back, and the same player goes
 * straight back up for a fresh blind bid, with both first bids on the table.
 * A player can only be mulliganed once (no chains).
 *
 * The rules that move players live with the draft engine
 * (src/domain/draft/draft.ts: mulliganOfferAfter, decideSteal, which decides
 * a mulligan on offer too); this file holds the numbers and shapes they share.
 */
import type { Player, Side } from "@/domain/types";

/** Mulligans each side gets in a draft. */
export const MULLIGAN_COUNT = 1;

/** Each side's first bid on a player (null: it passed). */
export type FirstBids = Record<Side, number | null>;

/** A mulligan on offer: the player just won, by whom, for how much, and both first bids. */
export interface MulliganOffer {
  player: Player;
  from: Side;
  paid: number;
  first: FirstBids;
}

/** A draft's mulligans: how many each side has left, the one on offer, and the players already redone. */
export interface MulliganState {
  left: Record<Side, number>;
  offer: MulliganOffer | null;
  /** Players who've been mulliganed: they can't be again. */
  used: number[];
  /** The last mulligan called: the player going back up, who called it, and the first bids. */
  last: { player: Player; by: Side; first: FirstBids } | null;
}

/** Mulligan's state at the start of a draft. */
export const freshMulligans = (): MulliganState => ({
  left: { user: MULLIGAN_COUNT, cpu: MULLIGAN_COUNT },
  offer: null,
  used: [],
  last: null,
});
