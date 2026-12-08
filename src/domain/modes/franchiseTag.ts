/**
 * Franchise Tag: the standard 5-man, $25 blind-bid draft, but before the
 * bidding each GM tags one player on the board, in secret. Win your own
 * tagged player and you pay half (rounded up). Win the other GM's tagged
 * player and you pay double (all you have left, at most). If you both tagged
 * the same player, it's a normal sale. A tag is shown once its player is sold.
 *
 * The tags are made on the draft's nomination turns (src/domain/draft/draft:
 * a nomination before the bidding is a tag); the price change is
 * tagPrice / priceTaggedSale here, applied after each sale.
 */
import { startNomination, type DraftState } from "@/domain/draft/draft";
import type { Side } from "@/domain/types";

/** Who tagged whom (a player id each; null: not tagged yet). */
export type Tags = Record<Side, number | null>;

/** Turns a fresh draft into a Franchise Tag draft: both GMs tag first (the user's turn first), then the bidding. */
export function startTagging(state: DraftState): DraftState {
  return { ...startNomination(state, "user"), tags: { user: null, cpu: null } };
}

/** What the winner of a player pays, given the tags: half for his own tag, double for the other's (up to `cap`). */
export function tagPrice(bid: number, winner: Side, playerId: number, tags: Tags, cap: number): number {
  const mine = tags[winner] === playerId;
  const theirs = tags[winner === "user" ? "cpu" : "user"] === playerId;
  if (mine && !theirs) return Math.ceil(bid / 2);
  if (theirs && !mine) return Math.min(cap, bid * 2);
  return bid;
}

/** Whether the draft is still in its tagging turns (someone hasn't tagged yet). */
export function tagging(state: Pick<DraftState, "tags">): boolean {
  return !!state.tags && (state.tags.user === null || state.tags.cpu === null);
}

/** Who tagged this player: the sides whose tag is on him. */
export function taggedBy(state: Pick<DraftState, "tags">, playerId: number): Side[] {
  const t = state.tags;
  if (!t) return [];
  return (["user", "cpu"] as Side[]).filter((s) => t[s] === playerId);
}
