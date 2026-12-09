/**
 * Pick Auction: the standard 5-man, $25 draft, but you don't bid on a player.
 * Each round both GMs blind-bid for the next pick; the higher bid pays and
 * then chooses anyone left on the board. A tie goes to whoever holds the
 * edge, and the edge passes to the other GM once it's used (a coin flip
 * decides who has it first). Once a roster is full, the rest of the board
 * goes to the other side.
 *
 * The picks run on the draft's nomination turns (src/domain/draft/draft:
 * resolvePickBids settles a round's bids; the winner's nomination is the
 * pick, made there and then at the price bid).
 */
import { startNomination, type DraftState } from "@/domain/draft/draft";
import type { Side } from "@/domain/types";

/** The round just won: who has the pick, at what price, and both bids. */
export interface PickWin {
  side: Side;
  price: number;
  userBid: number;
  cpuBid: number;
  userPassed: boolean;
  cpuPassed: boolean;
  /** The bids tied and the edge decided it. */
  tie: boolean;
}

export interface PickAuctionState {
  /** Who wins a tied round (then it passes to the other GM). */
  edge: Side;
  /** The pick being made now (null while bidding). */
  won: PickWin | null;
}

/** Turns a fresh draft into a Pick Auction: the board dealt, bidding for the first pick, `edge` winning ties first. */
export function startPickAuction(state: DraftState, edge: Side): DraftState {
  return {
    ...startNomination(state, edge),
    phase: "bidding",
    pick: { edge, won: null },
  };
}

/** Whether this is a Pick Auction draft. */
export const isPickAuction = (state: Pick<DraftState, "pick">): boolean => !!state.pick;
