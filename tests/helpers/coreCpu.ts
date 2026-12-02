/**
 * Starting-state builders for the draft-engine and 1v1 CPU-brain tests
 * (tests/unit/draft/, tests/unit/cpu/brain*): bid actions, fresh drafts on a
 * real pool, drafts part-way through, and filled rosters. Everything random
 * runs inside `withSeed`.
 */
import {
  createModeDraft,
  resolveRound,
  settle,
  type BidAction,
  type DraftState,
  type ModeDraftOptions,
} from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Player, Roster, RosterEntry } from "@/domain/types";

export const POOL_ID = "modern-day";

export const bid = (amount: number): BidAction => ({ passed: false, amount });
export const PASS: BidAction = { passed: true };

/** A fresh standard CPU draft on a seeded draw of the Modern Day pool, before any bid. */
export const freshDraft = (seed: string, opts: Partial<ModeDraftOptions> = {}): DraftState =>
  withSeed(seed, () => createModeDraft({ category: POOL_ID, pool: drawPool(POOL_ID), difficulty: "starter", ...opts }));

/**
 * A draft `rounds` bidding rounds in: the user bids a scripted $0–$4 and the
 * CPU $0–$3 (passing now and then), each round settled. Stops early if the
 * draft leaves bidding.
 */
export function midDraft(seed: string, rounds: number, start: DraftState = freshDraft(seed)): DraftState {
  return withSeed(`${seed}:mid`, () => {
    let s = start;
    for (let r = 0; r < rounds && s.phase === "bidding"; r++) {
      const k = (s.currentPlayer!.id + r) % 7;
      s = settle(resolveRound(s, bid(k % 5), k === 6 ? PASS : bid(k % 4)));
    }
    return s;
  });
}

/** A roster entry paid at `paid`. */
export const won = (player: Player, paid = 1): RosterEntry => ({ player, paid, userBid: paid, cpuBid: paid });

/** `players` in slot order, as a roster; null leaves a slot open. */
export const rosterOf = (players: (Player | null)[], paid = 1): Roster => players.map((p) => (p ? won(p, paid) : null));

/** The same player with another rating (same id, positions and teams). */
export const rated = (p: Player, rating: number): Player => ({ ...p, rating });
