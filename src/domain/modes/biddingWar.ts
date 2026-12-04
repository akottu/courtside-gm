/**
 * Bidding War (vs the CPU only): the standard 5-man draft, but each player is
 * an open ascending auction instead of a blind bid. The two sides take turns:
 * on your turn you raise the price by $1 or drop out, on a short clock. When
 * one side drops, the other has him at the price it last raised to. If the
 * first side drops before anyone bids, the other can take him for $1 or drop
 * too (both out with no bid: a mutual pass, as in the standard draft).
 *
 * Who opens alternates player by player. The CPU decides its limit once per
 * player (the standard brain's bid on him) and raises while the next price is
 * within it.
 */
import { cpuActionFor, resolveRound, type BidAction, type DraftState } from "@/domain/draft/draft";
import type { Side } from "@/domain/types";

/** Seconds you have for each raise against the CPU; run out and you drop. */
export const WAR_SECONDS = 6;
/** Head-to-head, a little longer, for the round trip to the server. */
export const WAR_LIVE_SECONDS = 8;
/** How long the CPU takes over its raise, so the auction reads as one. */
export const WAR_CPU_MS = 700;

/** One player's auction: the price so far, who holds it, whose turn, who's out, and the CPU's limit. */
export interface WarState {
  playerId: number;
  price: number;
  leader: Side | null;
  turn: Side;
  out: Record<Side, boolean>;
  /** The most the CPU will raise to on him (0: it won't bid). */
  cpuLimit: number;
}

const other = (side: Side): Side => (side === "user" ? "cpu" : "user");
const budgetOf = (state: DraftState, side: Side) => (side === "user" ? state.userBudget : state.cpuBudget);

/** Who opens the auction for the player up: the sides take turns, player by player. */
export const warOpener = (state: Pick<DraftState, "history">): Side =>
  state.history.length % 2 === 0 ? "user" : "cpu";

/** The most the CPU will raise to on the player up: its standard bid on him, never past its money. */
export function cpuWarLimit(state: DraftState): number {
  const a = cpuActionFor(state);
  return a.passed ? 0 : Math.min(a.amount, state.cpuBudget);
}

/** Opens the auction for the player up (once per time he comes up); otherwise the draft as it is. */
export function startWar(state: DraftState): DraftState {
  if (state.phase !== "bidding" || !state.currentPlayer || state.war) return state;
  // A side that opens with no money drops at once.
  return settleWar({
    ...state,
    war: {
      playerId: state.currentPlayer.id,
      price: 0,
      leader: null,
      turn: warOpener(state),
      out: { user: false, cpu: false },
      cpuLimit: cpuWarLimit(state),
    },
  });
}

/**
 * Head-to-head: opens the auction for the player up, with no CPU limit in it
 * (each side is a person, or a CPU seat that works out its own at its turn).
 */
export function openMatchWar(state: DraftState): DraftState {
  const s = startWar({ ...state, war: state.war ?? null });
  return s.war && s.war.cpuLimit !== 0 ? { ...s, war: { ...s.war, cpuLimit: 0 } } : s;
}

/** A CPU seat's move on its turn in a head-to-head auction: raise while the next dollar is within its bid on him. */
export function seatWarRaises(state: DraftState, limit: number): boolean {
  const w = state.war;
  return Boolean(w && w.price + 1 <= limit && canRaise(state, w.turn));
}

/** Whether `side` may raise now: its turn, still in, and it can afford the next dollar. */
export function canRaise(state: DraftState, side: Side): boolean {
  const w = state.war;
  return Boolean(
    w && state.phase === "bidding" && w.turn === side && !w.out[side] && w.price + 1 <= budgetOf(state, side),
  );
}

/** `side` raises the price by $1 and holds it; the turn passes, or the auction ends if the other side is out. */
export function warRaise(state: DraftState, side: Side): DraftState {
  const w = state.war;
  if (!w || !canRaise(state, side)) return state;
  return settleWar({ ...state, war: { ...w, price: w.price + 1, leader: side, turn: other(side) } });
}

/** `side` drops out; the auction ends if the other side holds the price or is out too. */
export function warDrop(state: DraftState, side: Side): DraftState {
  const w = state.war;
  if (!w || state.phase !== "bidding" || w.turn !== side || w.out[side]) return state;
  return settleWar({ ...state, war: { ...w, out: { ...w.out, [side]: true }, turn: other(side) } });
}

/** The CPU's move when it's its turn: raise while the next dollar is within its limit, else drop. */
export function cpuWarMove(state: DraftState): DraftState {
  const w = state.war;
  if (!w || w.turn !== "cpu") return state;
  return w.price + 1 <= w.cpuLimit && canRaise(state, "cpu") ? warRaise(state, "cpu") : warDrop(state, "cpu");
}

// Ends the auction once it's decided: whoever holds the price while the other
// is out wins at that price; both out with no bid is a mutual pass. A side that
// can't afford to raise on its turn drops at once. The round then resolves as
// any bid does, so the reveal, placement and next player work as usual.
function settleWar(state: DraftState): DraftState {
  const w = state.war!;
  const pass: BidAction = { passed: true };
  if (w.out.user && w.out.cpu) return resolveRound({ ...state, war: null }, pass, pass);
  const loser = w.out.user ? "user" : w.out.cpu ? "cpu" : null;
  if (loser && w.leader === other(loser)) {
    const won: BidAction = { passed: false, amount: w.price };
    const lost: BidAction = w.price > 1 ? { passed: false, amount: w.price - 1 } : pass;
    const s = { ...state, war: null };
    return w.leader === "user" ? resolveRound(s, won, lost) : resolveRound(s, lost, won);
  }
  // Still going: whoever's turn it is and can't afford the next dollar drops.
  if (!w.out[w.turn] && w.price + 1 > budgetOf(state, w.turn)) return warDrop(state, w.turn);
  // The side whose turn it is already dropped (the opener, before anyone bid): play passes back.
  if (w.out[w.turn]) return settleWar({ ...state, war: { ...w, turn: other(w.turn) } });
  return state;
}

/**
 * How an auction between two limits ends (the CPU arena's two CPUs, and the
 * rule written out): they raise $1 in turns from `opener` until one would go
 * past its limit. A limit of 0 never bids.
 */
export function warOutcome(limits: Record<Side, number>, opener: Side): { winner: Side | null; price: number } {
  let price = 0;
  let turn = opener;
  let leader: Side | null = null;
  const out: Record<Side, boolean> = { user: false, cpu: false };
  for (let guard = 0; guard < 1000; guard++) {
    if (out.user && out.cpu) return { winner: null, price: 0 };
    if (leader && out[other(leader)]) return { winner: leader, price };
    if (!out[turn]) {
      if (price + 1 <= limits[turn]) {
        price++;
        leader = turn;
      } else out[turn] = true;
    }
    turn = other(turn);
  }
  return { winner: leader, price };
}
