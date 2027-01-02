import { tagging } from "@/domain/modes/franchiseTag";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { kFor } from "./rating";
import {
  autoNomination,
  cpuActionFor as engineCpuAction,
  cpuNominationFor,
  cpuWantsMulligan,
  cpuWantsSteal,
  decideSteal,
  flipPerspective,
  nominate,
  pickSlotFromOptions,
  placeUserPick,
  resolveRound,
  rulesOf,
  settle,
  type BidAction,
  type DraftState,
} from "@/domain/draft/draft";
import { buildGameRecord, type NewGameRecord } from "@/domain/gameRecord";
import { generateSeriesNarrative } from "@/domain/recap/narrative";
import { DEFICIT_ELO_PER_DOLLAR } from "@/domain/modes/deficit";
import { createMatchDraft, simulateMatchSeries, startingBudgets } from "@/domain/modes/modes";
import {
  eloChange,
  flipSeries,
  matchMode,
  personalizeRecap,
  sealedPoolOf,
  sideOf,
  type MatchRow,
  type SealedBid,
} from "./pvp";
import { withSeed } from "@/domain/rng";
import { canRaise, openMatchWar, seatWarRaises, warDrop, warRaise } from "@/domain/modes/biddingWar";
import { type SeriesResult } from "@/domain/simulation/simulation";
import { type Player, type Side } from "@/domain/types";

/**
 * The server's match rules as pure functions: given the current match row
 * (and the bids for the turn in play), return the columns to write. No I/O
 * here, so the whole flow can be tested without a database. The route in
 * app/api/match does the reads, the version-checked writes, and auth.
 */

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

function seedOf(match: MatchRow): string {
  if (!match.seed) throw new Error("Match row was read without its seed.");
  return match.seed;
}

export function joinPatch(match: MatchRow, userId: string, displayName: string): MatchPatch {
  if (match.status !== "waiting") throw new MatchRuleError("This match has already started.");
  if (match.host_id === userId) throw new MatchRuleError("You can't join your own match.");
  if (match.invitee_id && match.invitee_id !== userId) throw new MatchRuleError("This challenge is for someone else.");
  // The mode's own draft: roster size, budgets (Deficit picks a short side
  // by coin flip), pool size. Players are placed in their best open slot.
  const humans: Side[] = match.format === "sealed" ? [] : ["user", "cpu"];
  const state = withSeed(seedOf(match), () =>
    openWar(match, {
      ...createMatchDraft(matchMode(match), match.category, Boolean(match.xfactor)),
      humans,
    }),
  );
  return {
    status: "active",
    guest_id: userId,
    guest_name: displayName,
    state,
    turn: 0,
    host_bid_in: false,
    guest_bid_in: false,
  };
}

export function validateBid(match: MatchRow, userId: string, action: BidAction): Side {
  if (match.format === "sealed") throw new MatchRuleError("This match uses sealed lists.");
  const side = sideOf(match, userId);
  if (!side) throw new MatchRuleError("You're not in this match.");
  if (match.status !== "active" || !match.state) throw new MatchRuleError("This match isn't in progress.");
  if (match.state.phase !== "bidding") throw new MatchRuleError("It's not time to bid.");
  if (side === "user" ? match.host_bid_in : match.guest_bid_in)
    throw new MatchRuleError("You've already bid this round.");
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
export function afterBidPatch(match: MatchRow, hostBid: BidAction | null, guestBid: BidAction | null): MatchPatch {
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
  if (!Number.isInteger(slot) || !state.placementOptions?.includes(slot))
    throw new MatchRuleError("That slot isn't an option.");
  return withSeed(seedOf(match), () => progressPatch(match, settle(placeUserPick(state, slot))));
}

/**
 * What the CPU bids for a seat it's playing: the vs CPU logic for the
 * match's mode (roster size, budgets, Full GM pricing), from that seat.
 */
export function cpuActionFor(match: MatchRow, side: Side, skill: CpuDifficulty = "all-star"): BidAction {
  const s = match.state;
  // Pick Auction bids for the next pick, with nobody up.
  if (!s?.currentPlayer && !s?.pick) return { passed: true };
  // The engine's CPU bids from the "cpu" side; flip to bid for the host.
  const view = side === "cpu" ? s : flipPerspective(s);
  return engineCpuAction({ ...view, difficulty: skill });
}

/** A sealed list for a seat the CPU is playing: its bid on every player, as if each came up first. */
export function cpuListFor(match: MatchRow, side: Side, skill: CpuDifficulty = "all-star"): SealedBid[] {
  const s = match.state;
  if (!s) return [];
  const view = side === "cpu" ? s : flipPerspective(s);
  const pool = sealedPoolOf(view);
  return pool.map((player) => {
    const a = engineCpuAction({
      ...view,
      currentPlayer: player,
      queue: pool.filter((p) => p !== player),
      difficulty: skill,
    });
    return { player_id: player.id, passed: a.passed, amount: a.passed ? 0 : a.amount };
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
    progressPatch(
      match,
      settle(placeUserPick(state, pickSlotFromOptions(entry.player.positions, options, rulesOf(state)))),
    ),
  );
}

/** Steal: this player takes (or lets go) the player the other side just won. */
export function stealPatch(match: MatchRow, userId: string, take: boolean): MatchPatch {
  const side = sideOf(match, userId);
  const state = match.state;
  if (!side || !state) throw new MatchRuleError("You're not in this match.");
  if (match.status !== "active" || state.phase !== "stealing") throw new MatchRuleError("There's no steal on offer.");
  if (state.pendingSide !== side) throw new MatchRuleError("It's your opponent's call.");
  return withSeed(seedOf(match), () => progressPatch(match, settle(decideSteal(state, side, take))));
}

/** Out of time to decide on a steal: the player stays where he is. */
export function autoStealPatch(match: MatchRow): MatchPatch {
  const state = match.state;
  if (!state || state.phase !== "stealing" || !state.pendingSide)
    throw new MatchRuleError("There's no steal on offer.");
  const side = state.pendingSide;
  return withSeed(seedOf(match), () => progressPatch(match, settle(decideSteal(state, side, false))));
}

/** Whether a CPU or bot seat takes the steal on offer, at its own level. */
export function cpuStealFor(match: MatchRow, skill: CpuDifficulty = "all-star"): boolean {
  const s = match.state;
  if (!s || s.phase !== "stealing") return false;
  // Mulligan's choice comes in the same phase: call it or not.
  const redo = s.mulligan?.offer;
  if (redo) return withSeed(seedOf(match), () => cpuWantsMulligan({ ...s, difficulty: skill }, redo));
  const offer = s.steal?.offer;
  if (!offer) return false;
  return withSeed(seedOf(match), () => cpuWantsSteal({ ...s, difficulty: skill }, offer));
}

const ZERO_BID: BidAction = { passed: false, amount: 0 };

// When both sides are out of money nobody can act, so those rounds play
// themselves ($0 each; repeat ties go to the coin flip, so this ends).
function playIdleRounds(state: DraftState): DraftState {
  let s = state;
  // Snake Draft has no money at all: every pick is still a choice.
  for (let guard = 0; guard < 80 && !s.snake && !s.cut && s.userBudget <= 0 && s.cpuBudget <= 0; guard++) {
    if (s.phase === "bidding") s = settle(resolveRound(s, ZERO_BID, ZERO_BID));
    else if (s.phase === "nominating" && s.nomination) {
      const p = autoNomination(s);
      if (!p) break;
      s = nominate(s, s.nomination.next, p.id);
    } else break;
  }
  return s;
}

/** Nomination: this player puts `playerId` up for bid. */
export function nominatePatch(match: MatchRow, userId: string, playerId: number): MatchPatch {
  const side = sideOf(match, userId);
  if (!side) throw new MatchRuleError("You're not in this match.");
  const s = match.state;
  if (match.status !== "active" || !s || s.phase !== "nominating" || !s.nomination)
    throw new MatchRuleError("It's not time to nominate.");
  if (s.nomination.next !== side)
    throw new MatchRuleError(
      tagging(s)
        ? "It's the other GM's turn to tag."
        : s.snake || s.cut || s.pick
          ? "It's the other GM's pick."
          : "It's the other GM's turn to nominate.",
    );
  const next = nominate(s, side, playerId);
  if (next === s)
    throw new MatchRuleError(
      s.snake || s.cut || s.pick ? "That player's not on the board." : "That player can't be nominated right now.",
    );
  return s.snake || s.cut || s.pick ? snakeStep(match, next) : { state: next };
}

/**
 * Snake Draft, You Cut I Choose, Pick Auction: a nomination is the move itself
 * (a pick, a player into Team A, the choice), so it's a whole move (the turn moves on,
 * and the last one plays the series).
 */
function snakeStep(match: MatchRow, next: DraftState): MatchPatch {
  return withSeed(seedOf(match), () => ({ ...progressPatch(match, next), turn: match.turn + 1 }));
}

/** Out of time to nominate: the best player who can be goes up, for whoever's turn it was. */
export function autoNominatePatch(match: MatchRow): MatchPatch {
  const s = match.state;
  if (!s || s.phase !== "nominating" || !s.nomination) throw new MatchRuleError("It's not time to nominate.");
  const p = autoNomination(s);
  if (!p) throw new MatchRuleError("Nobody left to nominate.");
  const next = nominate(s, s.nomination.next, p.id);
  return s.snake || s.cut ? snakeStep(match, next) : { state: next };
}

/** Who a CPU or bot seat nominates, from its own side. */
export function cpuNominationIdFor(match: MatchRow, side: Side, skill: CpuDifficulty = "all-star"): number | null {
  const s = match.state;
  if (!s) return null;
  const view = side === "cpu" ? s : flipPerspective(s);
  return withSeed(seedOf(match), () => cpuNominationFor(view, skill)?.id ?? null);
}

/** Bidding War: the player up gets his open auction (src/domain/modes/biddingWar). Other modes: unchanged. */
function openWar(match: MatchRow, state: DraftState): DraftState {
  return matchMode(match) === "bidding-war" ? openMatchWar(state) : state;
}

/**
 * Bidding War: this player raises the price $1 or drops out, on their turn.
 * When the auction ends the round resolves as any bid does, and the next
 * player's auction opens.
 */
export function warPatch(match: MatchRow, userId: string, raise: boolean): MatchPatch {
  const side = sideOf(match, userId);
  const s = match.state;
  if (!side || !s) throw new MatchRuleError("You're not in this match.");
  if (matchMode(match) !== "bidding-war") throw new MatchRuleError("Only Bidding War raises a dollar at a time.");
  if (match.status !== "active" || s.phase !== "bidding" || !s.war) throw new MatchRuleError("Nobody's up right now.");
  if (s.war.turn !== side) throw new MatchRuleError("It's your opponent's turn.");
  if (raise && !canRaise(s, side)) throw new MatchRuleError("You can't afford the next dollar.");
  return withSeed(seedOf(match), () => warStep(match, raise ? warRaise(s, side) : warDrop(s, side)));
}

/** Out of time on your turn in Bidding War: you drop out. */
export function warTimeoutPatch(match: MatchRow): MatchPatch {
  const s = match.state;
  if (!s || s.phase !== "bidding" || !s.war) throw new MatchRuleError("Nobody's up right now.");
  const turn = s.war.turn;
  return withSeed(seedOf(match), () => warStep(match, warDrop(s, turn)));
}

/** Whether a CPU or bot seat raises on its turn: while the next dollar is within its bid on him, at its level. */
export function cpuWarRaises(match: MatchRow, skill: CpuDifficulty = "all-star"): boolean {
  const s = match.state;
  if (!s?.war || s.phase !== "bidding") return false;
  const side = s.war.turn;
  const limit = withSeed(`${seedOf(match)}:war:${s.history.length}`, () => {
    const a = cpuActionFor({ ...match, state: s }, side, skill);
    return a.passed ? 0 : a.amount;
  });
  return seatWarRaises(s, limit);
}

// A raise that keeps the auction going is just the new state; one that ends it plays on to the next
// decision. Runs inside withSeed (a coin flip on a second mutual pass, the series).
function warStep(match: MatchRow, next: DraftState): MatchPatch {
  if (next.phase === "bidding" && next.war) return { state: next };
  return { ...progressPatch(match, settle(next)), turn: match.turn + 1 };
}

// Must run inside withSeed: the series draws from the match's sim streams.
function progressPatch(match: MatchRow, settled: DraftState): MatchPatch {
  const next = openWar(match, playIdleRounds(settled));
  if (next.phase !== "done") return { state: next };
  const series = simulateMatchSeries(matchMode(match), next);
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

/**
 * Deficit's rating handicap for each seat, against the other: the side with
 * less money counts as DEFICIT_ELO_PER_DOLLAR weaker per dollar of gap (so
 * the other side counts as that much stronger). Zero otherwise.
 */
export function deficitHandicap(match: MatchRow, state: DraftState | null): { host: number; guest: number } {
  if (matchMode(match) !== "deficit" || !state) return { host: 0, guest: 0 };
  const b = startingBudgets(state);
  const gap = (b.user - b.cpu) * DEFICIT_ELO_PER_DOLLAR;
  return { host: gap, guest: -gap };
}

/** Ratings and both players' game rows for a finished match. */
export function finishWrites(
  match: MatchRow,
  final: DraftState,
  series: SeriesResult,
  ratings: { host: number; guest: number; hostGames?: number; guestGames?: number },
): FinishWrites {
  if (!match.guest_id) throw new MatchRuleError("No opponent.");
  const hostWon = series.winner === "user";
  const h = deficitHandicap(match, final);
  // New players' games count double until they've played PROVISIONAL_GAMES in the mode (src/domain/pvp/rating).
  const hostRatingChange = eloChange(
    ratings.host,
    ratings.guest,
    hostWon ? 1 : 0,
    kFor(ratings.hostGames ?? 99),
    h.host,
  );
  const guestRatingChange = eloChange(
    ratings.guest,
    ratings.host,
    hostWon ? 0 : 1,
    kFor(ratings.guestGames ?? 99),
    h.guest,
  );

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
      match_mode: matchMode(match),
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
  if (side === "user" ? match.host_bid_in : match.guest_bid_in)
    throw new MatchRuleError("You've already submitted your list.");
  if (!Array.isArray(list)) throw new MatchRuleError("Bad list.");

  const pool = sealedPool(match.state);
  const budget = side === "user" ? match.state.userBudget : match.state.cpuBudget;
  const byId = new Map<number, SealedBid>();
  for (const raw of list as Record<string, unknown>[]) {
    const id = Number(raw?.player_id);
    const passed = raw?.passed === true;
    // A real number only: Number() would read null as $0 and "3" as $3.
    const amount = passed ? 0 : typeof raw?.amount === "number" ? raw.amount : Number.NaN;
    if (!pool.some((p) => p.id === id)) throw new MatchRuleError("Your list has a player who isn't in this pool.");
    if (byId.has(id)) throw new MatchRuleError("Your list has a player twice.");
    if (!passed && (!Number.isInteger(amount) || amount < 0 || amount > budget)) {
      throw new MatchRuleError(`Each bid must be a whole number from $0 to $${budget}.`);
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
export function afterListPatch(
  match: MatchRow,
  hostList: SealedBid[] | null,
  guestList: SealedBid[] | null,
): MatchPatch {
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
