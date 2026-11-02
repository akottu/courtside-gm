import { drawDraftPool } from "./categories";
import { getCpuBid } from "./cpu";
import { penaltyForSlot } from "./positionPenalty";
import { CategoryId, Player, ROSTER_POSITIONS, ROSTER_SIZE, Roster, RosterEntry, STARTING_BUDGET, Side } from "./types";

export type DraftPhase = "bidding" | "revealing" | "placing" | "done";

// A bid submission is either a dollar amount, or an explicit pass. Passing
// means "I don't want this player at all," which is stronger than bidding
// $0 ("I'll take them for free if nobody else pays either").
export type BidAction = { passed: true } | { passed: false; amount: number };

export interface RevealInfo {
  player: Player;
  userBid: number;
  cpuBid: number;
  userPassed: boolean;
  cpuPassed: boolean;
  winner: Side | null;
  amountPaid: number;
  tie: boolean;
  // True once this reveal was resolved by a forced coin flip (the second
  // time this player has hit a deadlock — tied bids or a mutual pass).
  coinFlip: boolean;
  // True when one side's roster was already full, so the player went to the
  // other side automatically for $0 with no bidding.
  forced: boolean;
}

export interface DraftState {
  category: CategoryId;
  queue: Player[];
  currentPlayer: Player | null;
  userBudget: number;
  cpuBudget: number;
  userRoster: Roster;
  cpuRoster: Roster;
  phase: DraftPhase;
  reveal: RevealInfo | null;
  pendingEntry: RosterEntry | null;
  // Tracks equal-bid ties (including $0/$0) per player id — requeued once,
  // forced to a coin flip the second time it happens on the same player.
  tieCounts: Record<number, number>;
}

export function openSlots(roster: Roster): number {
  return roster.filter((s) => s === null).length;
}

// Picks the open slot that costs this player the least position penalty,
// rather than just the nearest index — a genuine (if myopic, since future
// players aren't known yet) penalty-minimizing placement. Eligible for 0
// penalty at any of the player's listed positions. Also used to auto-place
// a user pick when the placement timer runs out.
export function bestSlotForPosition(positions: string[], roster: Roster): number {
  let best = -1;
  let bestPenalty = Infinity;
  roster.forEach((slot, idx) => {
    if (slot !== null) return;
    const penalty = penaltyForSlot(positions, idx);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      best = idx;
    }
  });
  return best === -1 ? roster.findIndex((s) => s === null) : best;
}

function canBid(budget: number, roster: Roster): boolean {
  return openSlots(roster) > 0 && budget >= 1;
}

export function canUserBid(state: DraftState): boolean {
  return state.phase === "bidding" && canBid(state.userBudget, state.userRoster);
}

// Generated to fill a specific slot, so filler players never incur a
// meaningless random position penalty — they're always "natural" for the spot.
// Fixed at a flat rating below the real player floor (45) so it's always
// unambiguously the worst player on the board, in the lowest (Emerald) tier.
const REPLACEMENT_RATING = 40;

function generateReplacementPlayer(position: string): Player {
  return {
    id: 9000 + Math.floor(Math.random() * 1_000_000),
    name: "Replacement Player",
    positions: [position],
    era: "N/A",
    teams: ["Free Agent"],
    rating: REPLACEMENT_RATING,
    accolades: ["Replacement Level"],
    categories: [],
  };
}

function fillWithReplacements(roster: Roster): Roster {
  return roster.map(
    (slot, idx) =>
      slot ?? {
        player: generateReplacementPlayer(ROSTER_POSITIONS[idx]),
        paid: 0,
        userBid: 0,
        cpuBid: 0,
        replacement: true,
      }
  );
}

// A side that's out of money can never win another bid, so its remaining
// slots are backfilled immediately rather than leaving the draft stuck.
function backfillBrokeSides(state: DraftState): DraftState {
  let userRoster = state.userRoster;
  let cpuRoster = state.cpuRoster;
  if (state.userBudget < 1 && openSlots(userRoster) > 0) userRoster = fillWithReplacements(userRoster);
  if (state.cpuBudget < 1 && openSlots(cpuRoster) > 0) cpuRoster = fillWithReplacements(cpuRoster);
  return { ...state, userRoster, cpuRoster };
}

export function createDraft(category: CategoryId, players: Player[]): DraftState {
  const queue = drawDraftPool(category, players);
  const [currentPlayer = null, ...rest] = queue;
  return {
    category,
    queue: rest,
    currentPlayer,
    userBudget: STARTING_BUDGET,
    cpuBudget: STARTING_BUDGET,
    userRoster: Array(ROSTER_SIZE).fill(null),
    cpuRoster: Array(ROSTER_SIZE).fill(null),
    phase: "bidding",
    reveal: null,
    pendingEntry: null,
    tieCounts: {},
  };
}

// Once one side's roster is full, the other side must take every remaining
// player it needs: no bidding, no passing, $0.
export function forcedRecipient(state: DraftState): Side | null {
  const userOpen = openSlots(state.userRoster) > 0;
  const cpuOpen = openSlots(state.cpuRoster) > 0;
  if (userOpen && !cpuOpen) return "user";
  if (cpuOpen && !userOpen) return "cpu";
  return null;
}

export function submitUserAction(state: DraftState, action: BidAction): DraftState {
  if (state.phase !== "bidding" || !state.currentPlayer) return state;
  const player = state.currentPlayer;

  const forced = forcedRecipient(state);
  if (forced) {
    const reveal: RevealInfo = {
      player,
      userBid: 0,
      cpuBid: 0,
      userPassed: forced !== "user",
      cpuPassed: forced !== "cpu",
      winner: forced,
      amountPaid: 0,
      tie: false,
      coinFlip: false,
      forced: true,
    };
    if (forced === "cpu") {
      const cpuRoster = [...state.cpuRoster];
      cpuRoster[bestSlotForPosition(player.positions, cpuRoster)] = { player, paid: 0, userBid: 0, cpuBid: 0 };
      return { ...state, cpuRoster, phase: "revealing", reveal, pendingEntry: null };
    }
    return {
      ...state,
      phase: "revealing",
      reveal,
      pendingEntry: { player, paid: 0, userBid: 0, cpuBid: 0 },
    };
  }

  const userEligible = canBid(state.userBudget, state.userRoster);
  const cpuEligible = canBid(state.cpuBudget, state.cpuRoster);

  // A side that can't bid at all (broke or roster full) is treated as
  // having passed — it has nothing to contribute to this round either way.
  const userPassed = userEligible ? action.passed : true;
  const userBid = userEligible && !action.passed ? Math.max(0, Math.min(Math.round(action.amount), state.userBudget)) : 0;

  const cpuDecision = cpuEligible
    ? getCpuBid({ player, budget: state.cpuBudget, slotsRemaining: openSlots(state.cpuRoster) })
    : { passed: true, amount: 0 };
  const cpuPassed = cpuDecision.passed;
  const cpuBid = cpuDecision.passed ? 0 : cpuDecision.amount;

  let winner: Side | null = null;
  let tie = false;
  let coinFlip = false;
  let tieCounts = state.tieCounts;
  let amountPaid = 0;

  if (userPassed && cpuPassed) {
    // Neither side wants this player right now — a deadlock exactly like a
    // tied bid, so it follows the same rule: back of the queue, and forced
    // to a coin flip if the same deadlock happens again (so the draft can
    // never stall forever on one player).
    tie = true;
    const timesTied = (tieCounts[player.id] ?? 0) + 1;
    tieCounts = { ...tieCounts, [player.id]: timesTied };
    if (timesTied >= 2) {
      coinFlip = true;
      winner = Math.random() < 0.5 ? "user" : "cpu";
    }
  } else if (userPassed) {
    // Only the CPU is bidding, so it wins at whatever it bid (no auction
    // pressure from an opponent who explicitly opted out).
    winner = "cpu";
    amountPaid = cpuBid;
  } else if (cpuPassed) {
    winner = "user";
    amountPaid = userBid;
  } else if (userBid === cpuBid) {
    // Includes $0/$0 — a genuine tie, not an automatic pass, since both
    // sides were still willing to take the player for free.
    tie = true;
    const timesTied = (tieCounts[player.id] ?? 0) + 1;
    tieCounts = { ...tieCounts, [player.id]: timesTied };
    // First tie on this player: nobody wins yet, they go to the back of the
    // queue. Second tie on the same player: a coin flip breaks it now.
    if (timesTied >= 2) {
      coinFlip = true;
      winner = Math.random() < 0.5 ? "user" : "cpu";
      amountPaid = winner === "user" ? userBid : cpuBid;
    }
  } else if (userBid > cpuBid) {
    winner = "user";
    amountPaid = userBid;
  } else {
    winner = "cpu";
    amountPaid = cpuBid;
  }

  const reveal: RevealInfo = {
    player,
    userBid,
    cpuBid,
    userPassed,
    cpuPassed,
    winner,
    amountPaid,
    tie,
    coinFlip,
    forced: false,
  };

  if (winner === "cpu") {
    const cpuRoster = [...state.cpuRoster];
    const slotIdx = bestSlotForPosition(player.positions, cpuRoster);
    cpuRoster[slotIdx] = { player, paid: amountPaid, userBid, cpuBid };
    return {
      ...state,
      cpuRoster,
      cpuBudget: state.cpuBudget - amountPaid,
      phase: "revealing",
      reveal,
      pendingEntry: null,
      tieCounts,
    };
  }

  if (winner === "user") {
    return {
      ...state,
      userBudget: state.userBudget - amountPaid,
      phase: "revealing",
      reveal,
      pendingEntry: { player, paid: amountPaid, userBid, cpuBid },
      tieCounts,
    };
  }

  return { ...state, phase: "revealing", reveal, pendingEntry: null, tieCounts };
}

function drawNextPlayer(state: DraftState): DraftState {
  const settled = backfillBrokeSides(state);

  let queue = settled.queue;
  // No winner this round (a tied bid, or a mutual pass) sends the player to
  // the back of the queue — nobody is ever discarded from the pool; a
  // resolution is only ever forced via the second-tie coin flip above.
  if (settled.reveal?.winner === null && settled.currentPlayer) {
    queue = [...queue, settled.currentPlayer];
  }

  const userDone = openSlots(settled.userRoster) === 0;
  const cpuDone = openSlots(settled.cpuRoster) === 0;

  if (userDone && cpuDone) {
    return { ...settled, phase: "done", currentPlayer: null, reveal: null, pendingEntry: null };
  }

  if (queue.length === 0) {
    const userRoster = fillWithReplacements(settled.userRoster);
    const cpuRoster = fillWithReplacements(settled.cpuRoster);
    return {
      ...settled,
      userRoster,
      cpuRoster,
      phase: "done",
      currentPlayer: null,
      reveal: null,
      pendingEntry: null,
    };
  }

  const [next, ...rest] = queue;
  return { ...settled, currentPlayer: next, queue: rest, phase: "bidding", reveal: null, pendingEntry: null };
}

// Called once the bid-reveal animation has finished playing.
export function advanceAfterReveal(state: DraftState): DraftState {
  if (state.phase !== "revealing") return state;
  if (state.reveal?.winner === "user" && state.pendingEntry) {
    // Only one open slot means there's no choice to make — place him there.
    if (openSlots(state.userRoster) === 1) {
      return placeUserPick({ ...state, phase: "placing" }, state.userRoster.findIndex((s) => s === null));
    }
    return { ...state, phase: "placing" };
  }
  return drawNextPlayer(state);
}

export function placeUserPick(state: DraftState, slotIndex: number): DraftState {
  if (state.phase !== "placing" || !state.pendingEntry) return state;
  if (slotIndex < 0 || slotIndex >= state.userRoster.length) return state;
  if (state.userRoster[slotIndex] !== null) return state;

  const userRoster = [...state.userRoster];
  userRoster[slotIndex] = state.pendingEntry;
  return drawNextPlayer({ ...state, userRoster, pendingEntry: null });
}

export function isDraftComplete(state: DraftState): boolean {
  return state.phase === "done";
}
