import playersData from "@/data/players.json";
import { createDraft, placeUserPick, resolveRound, settle, type BidAction, type DraftState } from "./draft";
import { buildGameRecord, type NewGameRecord } from "./gameRecords";
import { generateSeriesNarrative } from "./narrative";
import { eloChange, flipSeries, personalizeRecap, sideOf, type MatchRow } from "./pvp";
import { flipPerspective } from "./draft";
import { setSeed } from "./rng";
import { simulateSeries, type SeriesResult } from "./simulation";
import type { Player, Side } from "./types";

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
    "status" | "state" | "turn" | "host_bid_in" | "guest_bid_in" | "series" | "winner_id" | "guest_id" | "guest_name"
  >
>;

export class MatchRuleError extends Error {}

// rng.ts keeps its seed in module state, so seeded work must run start to
// finish with no await in between: the route's other requests interleave
// only at awaits.
function withSeed<T>(seed: string, fn: () => T): T {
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
  // No side places by hand: in an async match a placement would be one more
  // turn to wait on, so every won player goes straight to their best slot.
  const state = withSeed(seedOf(match), () => createDraft(match.category, PLAYERS, []));
  return { status: "active", guest_id: userId, guest_name: displayName, state, turn: 0, host_bid_in: false, guest_bid_in: false };
}

export function validateBid(match: MatchRow, userId: string, action: BidAction): Side {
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
