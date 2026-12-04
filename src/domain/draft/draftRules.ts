/**
 * Roster rules for the shared draft engine (src/domain/draft/draft.ts).
 *
 * The standard game, every alternative mode and head-to-head all run the same
 * bidding engine; what differs is the roster: how many slots, what each slot
 * is called, what it costs a player to play out of position, and how the
 * finished roster is rearranged into its best lineup. A DraftState names its
 * rules by id (so it stays plain, serializable data); missing means standard.
 */
import {
  BLACKTOP_POSITIONS,
  BLACKTOP_ROSTER_SIZE,
  blacktopPenalty,
  optimalBlacktopAssignment,
} from "@/domain/modes/blacktop";
import { GM_POSITIONS, GM_ROSTER_SIZE, GM_SLOT_WEIGHTS, gmPenalty, optimalGmAssignment } from "@/domain/modes/fullGm";
import { optimalAssignment, penaltyForSlot } from "./positionPenalty";
import { ROSTER_POSITIONS, ROSTER_SIZE, type Player, type Roster, type RosterEntry } from "@/domain/types";

export type DraftRulesId = "standard" | "blacktop" | "full-gm" | "package";

export interface DraftRules {
  id: DraftRulesId;
  rosterSize: number;
  /** Short label per slot, shown above the slot and on result rows. */
  slotLabels: readonly string[];
  /** Extra detail shown beside a slot's label on the draft board (Full GM's weight). */
  slotNotes?: readonly string[];
  /** How much each slot counts toward team strength, when slots differ (Full GM). */
  slotWeights?: readonly number[];
  /** Rating points lost by a player with these positions in this slot. */
  penalty: (positions: string[], slotIndex: number) => number;
  /**
   * How to break a tie between equally good open slots while drafting.
   * Standard keeps its original random pick; Full GM fills the lowest slot
   * first so a 13-man bench builds top-down instead of scattering.
   */
  slotTieBreak: "random" | "first";
  /** Rearranges a roster into its best lineup (run when the draft ends). */
  reoptimize: (roster: Roster) => Roster;
}

/** Places entries by a slot → player-index assignment. */
function placeBySlot(size: number, entries: RosterEntry[], slotToPlayer: number[]): Roster {
  const next: Roster = Array(size).fill(null);
  slotToPlayer.forEach((playerIdx, slot) => {
    if (playerIdx >= 0 && playerIdx < entries.length && slot < size) next[slot] = entries[playerIdx];
  });
  return next;
}

function filled(roster: Roster): RosterEntry[] {
  return roster.filter((e): e is RosterEntry => e !== null);
}

/**
 * Seats a partial roster (a draft that ended short) for the least total
 * penalty, choosing among every slot, not only the first ones. Ties keep the
 * first seating found. At most 5·4·3·2 seatings, so brute force is fine.
 */
function seatPartial(entries: RosterEntry[], size: number, penalty: DraftRules["penalty"]): Roster {
  let best: number[] = [];
  let bestPenalty = Infinity;
  const seats: number[] = [];
  const used = new Set<number>();
  const search = (i: number, total: number) => {
    if (total >= bestPenalty) return;
    if (i === entries.length) {
      best = [...seats];
      bestPenalty = total;
      return;
    }
    for (let slot = 0; slot < size; slot++) {
      if (used.has(slot)) continue;
      used.add(slot);
      seats.push(slot);
      search(i + 1, total + penalty(entries[i].player.positions, slot));
      seats.pop();
      used.delete(slot);
    }
  };
  search(0, 0);
  const next: Roster = Array(size).fill(null);
  entries.forEach((entry, i) => {
    next[best[i]] = entry;
  });
  return next;
}

const STANDARD: DraftRules = {
  id: "standard",
  rosterSize: ROSTER_SIZE,
  slotLabels: ROSTER_POSITIONS,
  penalty: penaltyForSlot,
  slotTieBreak: "random",
  reoptimize(roster) {
    const entries = filled(roster);
    if (entries.length <= 1) return roster;
    if (entries.length < ROSTER_SIZE) return seatPartial(entries, ROSTER_SIZE, penaltyForSlot);
    // optimalAssignment returns player index → slot.
    const playerToSlot = optimalAssignment(entries.map((e) => ({ positions: e.player.positions })));
    const next: Roster = roster.map(() => null);
    entries.forEach((entry, i) => {
      next[playerToSlot[i]] = entry;
    });
    return next;
  },
};

const BLACKTOP: DraftRules = {
  id: "blacktop",
  rosterSize: BLACKTOP_ROSTER_SIZE,
  slotLabels: BLACKTOP_POSITIONS,
  penalty: blacktopPenalty,
  slotTieBreak: "random",
  reoptimize(roster) {
    const entries = filled(roster);
    if (entries.length <= 1) return roster;
    if (entries.length < BLACKTOP_ROSTER_SIZE) return seatPartial(entries, BLACKTOP_ROSTER_SIZE, blacktopPenalty);
    // optimalBlacktopAssignment returns slot → player index.
    return placeBySlot(
      BLACKTOP_ROSTER_SIZE,
      entries,
      optimalBlacktopAssignment(entries.map((e) => e.player as Player)),
    );
  },
};

const FULL_GM: DraftRules = {
  id: "full-gm",
  rosterSize: GM_ROSTER_SIZE,
  slotLabels: GM_POSITIONS,
  slotNotes: GM_SLOT_WEIGHTS.map((w) => `×${w}`),
  slotWeights: GM_SLOT_WEIGHTS,
  penalty: gmPenalty,
  slotTieBreak: "first",
  reoptimize(roster) {
    const entries = filled(roster);
    if (entries.length <= 1) return roster;
    // optimalGmAssignment returns slot → player index (starters, then bench by rating).
    return placeBySlot(GM_ROSTER_SIZE, entries, optimalGmAssignment(entries.map((e) => e.player)));
  },
};

/**
 * Package Deal: players come up in pairs and each slot holds a pair, so the
 * draft is three pairs a side. Positions sort themselves out at the end, when
 * the six become your best five (src/domain/modes/packageDeal).
 */
const PACKAGE: DraftRules = {
  id: "package",
  rosterSize: 3,
  slotLabels: ["Pair 1", "Pair 2", "Pair 3"],
  penalty: () => 0,
  slotTieBreak: "first",
  reoptimize: (roster) => roster,
};

const RULES: Record<DraftRulesId, DraftRules> = {
  standard: STANDARD,
  blacktop: BLACKTOP,
  "full-gm": FULL_GM,
  package: PACKAGE,
};

export function getDraftRules(id: DraftRulesId | undefined | null): DraftRules {
  return (id && RULES[id]) || STANDARD;
}
