import playersData from "@/data/players.json";
import { createDraft, pickSlotFromOptions, placeUserPick, resolveRound, settle, type BidAction, type DraftState } from "./draft";
import { buildGameRecord, type NewGameRecord } from "./gameRecords";
import { getCpuBid } from "./cpu";
import { generateSeriesNarrative } from "./narrative";
import { eloChange, flipSeries, personalizeRecap, sealedPoolOf, sideOf, type MatchRow, type SealedBid } from "./pvp";
import { flipPerspective } from "./draft";
import { setSeed } from "./rng";
import { simulateSeries, type SeriesResult } from "./simulation";
import { ROSTER_SIZE, STARTING_BUDGET, type Player, type Side } from "./types";

/**
 * The server's match rules as pure functions: given the current match row
 * (and the bids for the turn in play), return the columns to write. No I/O
 * here, so the whole flow can be tested without a database. The route in
 * app/api/match does the reads, the version-checked writes, and auth.
 */

const PLAYERS = playersData as Player[];

export type MatchPatch = Partial<
  Pick<
    MatchRow,
    | "status"
    | "state"
    | "turn"
    | "host_bid_in"
    | "guest_bid_in"
    | "series"
    | "winner_id"
    | "guest_id"
    | "guest_name"
    | "host_ready"
    | "guest_ready"
    | "host_misses"
    | "guest_misses"
    | "host_cpu"
    | "guest_cpu"
  >
>;

export class MatchRuleError extends Error {}

// rng.ts keeps its seed in module state, so seeded work must run start to
// finish with no await in between: the route's other requests interleave
// only at awaits.
export function withSeed<T>(seed: string, fn: () => T): T {
  setSeed(seed);
  try {
    return fn();
  } finally {
    setSeed(null);
  }
}

function seedOf(match: MatchRow): string {
  if (!match.seed) throw new Error("Match row was read without its seed.");
  return match.seed;
}

export function joinPatch(match: MatchRow, userId: string, displayName: string): MatchPatch {
  if (match.status !== "waiting") throw new MatchRuleError("This match has already started.");
  if (match.host_id === userId) throw new MatchRuleError("You can't join your own match.");
  // Round by round and live: each player picks the slot for anyone they win
  // (when there's a real choice), like the CPU game. Sealed lists resolve in
  // one go, so there every won player goes straight to their best slot.
  const humans: Side[] = match.format === "sealed" ? [] : ["user", "cpu"];
  const state = withSeed(seedOf(match), () => createDraft(match.category, PLAYERS, humans));
  return { status: "active", guest_id: userId, guest_name: displayName, state, turn: 0, host_bid_in: false, guest_bid_in: false };
}

export function validateBid(match: MatchRow, userId: string, action: BidAction): Side {
  if (match.format === "sealed") throw new MatchRuleError("This match uses sealed lists.");
  const side = sideOf(match, userId);
  if (!side) throw new MatchRuleError("You're not in this match.");
  if (match.status !== "active" || !match.state) throw new MatchRuleError("This match isn't in progress.");
  if (match.state.phase !== "bidding") throw new MatchRuleError("It's not time to bid.");
  if ((side === "user" ? match.host_bid_in : match.guest_bid_in)) throw new MatchRuleError("You've already bid this round.");
  if ((side === "user" ? match.state.userBudget : match.state.cpuBudget) <= 0) {
    throw new MatchRuleError("You're out of budget, so you bid $0 automatically.");
  }
  if (!action.passed) {
    const budget = side === "user" ? match.state.userBudget : match.state.cpuBudget;
    if (!Number.isInteger(action.amount) || action.amount < 0 || action.amount > budget) {
      throw new MatchRuleError(`Bid must be a whole number from $0 to $${budget}.`);
    }
  }
  return side;
}

/**
 * After a bid lands: if both bids for this turn are in, resolve the round and
 * settle until the next decision; otherwise just mark this side as in.
 */
export function afterBidPatch(
  match: MatchRow,
  hostBid: BidAction | null,
  guestBid: BidAction | null
): MatchPatch {
  if (!match.state) throw new MatchRuleError("This match isn't in progress.");
  // A broke side's $0 is implied: it can't choose anything else.
  hostBid = hostBid ?? (match.state.userBudget <= 0 ? ZERO_BID : null);
  guestBid = guestBid ?? (match.state.cpuBudget <= 0 ? ZERO_BID : null);
  if (!hostBid || !guestBid) {
    return { host_bid_in: hostBid !== null, guest_bid_in: guestBid !== null };
  }
  const state = match.state;
  const [h, g] = [hostBid, guestBid];
  return withSeed(seedOf(match), () => {
    const next = settle(resolveRound(state, h, g));
    return { ...progressPatch(match, next), turn: match.turn + 1, host_bid_in: false, guest_bid_in: false };
  });
}

export function placePatch(match: MatchRow, userId: string, slot: number): MatchPatch {
  const side = sideOf(match, userId);
  const state = match.state;
  if (!side || !state) throw new MatchRuleError("You're not in this match.");
  if (match.status !== "active" || state.phase !== "placing") throw new MatchRuleError("Nothing to place right now.");
  if (state.pendingSide !== side) throw new MatchRuleError("It's your opponent's pick to place.");
  if (!Number.isInteger(slot) || !state.placementOptions?.includes(slot)) throw new MatchRuleError("That slot isn't an option.");
  return withSeed(seedOf(match), () => progressPatch(match, settle(placeUserPick(state, slot))));
}

/** What the CPU bids for a seat it's playing (the same logic as the vs CPU game). */
export function cpuActionFor(match: MatchRow, side: Side): BidAction {
  const s = match.state;
  if (!s?.currentPlayer) return { passed: true };
  const budget = side === "user" ? s.userBudget : s.cpuBudget;
  const roster = side === "user" ? s.userRoster : s.cpuRoster;
  const d = getCpuBid({ player: s.currentPlayer, budget, slotsRemaining: roster.filter((e) => e === null).length });
  return d.passed ? { passed: true } : { passed: false, amount: Math.min(budget, Math.max(0, Math.round(d.amount))) };
}

/** A sealed list for a seat the CPU is playing: its bid on every player, full budget. */
export function cpuListFor(match: MatchRow, side: Side): SealedBid[] {
  const s = match.state;
  if (!s) return [];
  const budget = side === "user" ? s.userBudget : s.cpuBudget;
  return sealedPoolOf(s).map((player) => {
    const d = getCpuBid({ player, budget, slotsRemaining: ROSTER_SIZE });
    return { player_id: player.id, passed: d.passed, amount: d.passed ? 0 : Math.min(budget, Math.max(0, Math.round(d.amount))) };
  });
}

/** Out of time to place: the player goes to their best open slot, as the CPU would pick. */
export function autoPlacePatch(match: MatchRow): MatchPatch {
  const state = match.state;
  if (!state || state.phase !== "placing" || !state.pendingEntry || !state.placementOptions) {
    throw new MatchRuleError("Nothing to place right now.");
  }
  const entry = state.pendingEntry;
  const options = state.placementOptions;
  return withSeed(seedOf(match), () =>
    progressPatch(match, settle(placeUserPick(state, pickSlotFromOptions(entry.player.positions, options))))
  );
}

const ZERO_BID: BidAction = { passed: false, amount: 0 };

// When both sides are out of money nobody can act, so those rounds play
// themselves ($0 each; repeat ties go to the coin flip, so this ends).
function playIdleRounds(state: DraftState): DraftState {
  let s = state;
  for (let guard = 0; guard < 40 && s.phase === "bidding" && s.userBudget <= 0 && s.cpuBudget <= 0; guard++) {
    s = settle(resolveRound(s, ZERO_BID, ZERO_BID));
  }
  return s;
}

// Must run inside withSeed: the series draws from the match's sim streams.
function progressPatch(match: MatchRow, settled: DraftState): MatchPatch {
  const next = playIdleRounds(settled);
  if (next.phase !== "done") return { state: next };
  const series = simulateSeries(next.userRoster, next.cpuRoster);
  return {
    state: next,
    status: "done",
    series,
    winner_id: series.winner === "user" ? match.host_id : match.guest_id,
  };
}

export interface FinishWrites {
  hostRatingChange: number;
  guestRatingChange: number;
  games: NewGameRecord[];
}

/** Ratings and both players' game rows for a finished match. */
export function finishWrites(
  match: MatchRow,
  final: DraftState,
  series: SeriesResult,
  ratings: { host: number; guest: number }
): FinishWrites {
  if (!match.guest_id) throw new MatchRuleError("No opponent.");
  const hostWon = series.winner === "user";
  const hostRatingChange = eloChange(ratings.host, ratings.guest, hostWon ? 1 : 0);
  const guestRatingChange = eloChange(ratings.guest, ratings.host, hostWon ? 0 : 1);

  const guestView = flipPerspective(final);
  const guestSeries = flipSeries(series);
  const hostName = match.host_name;
  const guestName = match.guest_name ?? "Opponent";

  const row = (userId: string, view: DraftState, s: SeriesResult, opponent: string): NewGameRecord => {
    const recap = personalizeRecap(generateSeriesNarrative(s, view.userRoster, view.cpuRoster), opponent);
    return {
      ...buildGameRecord({
        userId,
        category: match.category,
        userRoster: view.userRoster,
        cpuRoster: view.cpuRoster,
        history: view.history,
        series: s,
        recapText: recap,
        recapSource: "template",
      }),
      mode: "pvp_async",
      opponent_name: opponent,
    };
  };

  return {
    hostRatingChange,
    guestRatingChange,
    games: [row(match.host_id, final, series, guestName), row(match.guest_id, guestView, guestSeries, hostName)],
  };
}

// ---------------------------------------------------------------------------
// Sealed lists
// ---------------------------------------------------------------------------

/** The pool in the order it will resolve: what each list is written against. */
export const sealedPool = (state: DraftState): Player[] => sealedPoolOf(state);

/** Checks a submitted list and returns it in pool order. */
export function validateList(match: MatchRow, userId: string, list: unknown): { side: Side; list: SealedBid[] } {
  const side = sideOf(match, userId);
  if (!side) throw new MatchRuleError("You're not in this match.");
  if (match.format !== "sealed") throw new MatchRuleError("This match is played round by round.");
  if (match.status !== "active" || !match.state || match.state.phase !== "bidding") {
    throw new MatchRuleError("This match isn't taking lists.");
  }
  if (side === "user" ? match.host_bid_in : match.guest_bid_in) throw new MatchRuleError("You've already submitted your list.");
  if (!Array.isArray(list)) throw new MatchRuleError("Bad list.");

  const pool = sealedPool(match.state);
  const byId = new Map<number, SealedBid>();
  for (const raw of list as Record<string, unknown>[]) {
    const id = Number(raw?.player_id);
    const passed = raw?.passed === true;
    const amount = passed ? 0 : Number(raw?.amount);
    if (!pool.some((p) => p.id === id)) throw new MatchRuleError("Your list has a player who isn't in this pool.");
    if (byId.has(id)) throw new MatchRuleError("Your list has a player twice.");
    if (!passed && (!Number.isInteger(amount) || amount < 0 || amount > STARTING_BUDGET)) {
      throw new MatchRuleError(`Each bid must be a whole number from $0 to $${STARTING_BUDGET}.`);
    }
    byId.set(id, { player_id: id, passed, amount });
  }
  if (byId.size !== pool.length) throw new MatchRuleError("Bid or pass on every player in the pool.");
  return { side, list: pool.map((p) => byId.get(p.id) as SealedBid) };
}

/**
 * Plays the whole draft from two sealed lists. Players come up in pool order
 * and each side's listed bid is used; a bid that's more than that side has
 * left by then is dropped (it counts as a pass, and the history says so).
 * A tie or mutual pass sends the player to the back, and the second deadlock
 * on the same player is a coin flip, exactly as in round-by-round play. When
 * one roster fills, the rest of the pool goes to the other side free.
 */
export function resolveSealed(state: DraftState, hostList: SealedBid[], guestList: SealedBid[]): DraftState {
  const actionFor = (list: SealedBid[], playerId: number, budget: number): { action: BidAction; dropped?: number } => {
    const line = list.find((b) => b.player_id === playerId);
    if (!line || line.passed) return { action: { passed: true } };
    if (budget > 0 && line.amount > budget) return { action: { passed: true }, dropped: line.amount };
    return { action: { passed: false, amount: line.amount } };
  };

  let s = state;
  for (let guard = 0; guard < 100 && s.phase === "bidding" && s.currentPlayer; guard++) {
    const id = s.currentPlayer.id;
    const host = actionFor(hostList, id, s.userBudget);
    const guest = actionFor(guestList, id, s.cpuBudget);
    const before = s.history.length;
    s = settle(resolveRound(s, host.action, guest.action));
    if (host.dropped !== undefined || guest.dropped !== undefined) {
      const history = [...s.history];
      history[before] = {
        ...history[before],
        ...(host.dropped !== undefined ? { userDropped: host.dropped } : {}),
        ...(guest.dropped !== undefined ? { cpuDropped: guest.dropped } : {}),
      };
      s = { ...s, history };
    }
  }
  return s;
}

/** After a list lands: resolve the draft once both are in, else mark this side in. */
export function afterListPatch(match: MatchRow, hostList: SealedBid[] | null, guestList: SealedBid[] | null): MatchPatch {
  if (!match.state) throw new MatchRuleError("This match isn't in progress.");
  if (!hostList || !guestList) return { host_bid_in: hostList !== null, guest_bid_in: guestList !== null };
  const state = match.state;
  return withSeed(seedOf(match), () => ({
    ...progressPatch(match, resolveSealed(state, hostList, guestList)),
    turn: match.turn + 1,
    host_bid_in: true,
    guest_bid_in: true,
  }));
}
