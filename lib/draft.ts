import { drawFromPool } from "./categories";
import { getCpuBid, type CpuDifficulty } from "./cpu";
import { penaltyForSlot } from "./positionPenalty";
import { drawPool } from "./pools";
import { CategoryId, Player, ROSTER_SIZE, Roster, RosterEntry, STARTING_BUDGET, Side } from "./types";
import { random } from "./rng";

export type DraftPhase = "bidding" | "revealing" | "placing" | "auto-awarding" | "done";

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
  // Sealed lists only: a bid this side had listed but could no longer
  // afford when the player came up, so it counted as a pass.
  userDropped?: number;
  cpuDropped?: number;
}

// A single resolved event in the draft's chronological log: either a bidding
// round (won outright, tied, or a coin flip) or an automatic free transfer
// once one side's roster already filled up. Rendered as "Draft History" on
// the results screen.
export interface HistoryEntry extends RevealInfo {
  round: number;
  autoAwarded: boolean;
}

// The free transfer currently being shown. Once one side's roster fills up,
// the rest of the pool goes to the other side one player at a time rather
// than all at once, so the user actually sees each player they're handed.
export interface AutoAward {
  player: Player;
  side: Side;
}

export interface DraftState {
  category: CategoryId | string;
  /** The full 10-player pool in presentation order (for challenge links). */
  pool: Player[];
  queue: Player[];
  currentPlayer: Player | null;
  userBudget: number;
  cpuBudget: number;
  userRoster: Roster;
  cpuRoster: Roster;
  phase: DraftPhase;
  reveal: RevealInfo | null;
  pendingEntry: RosterEntry | null;
  // Which roster slots the user may currently choose among while "placing" —
  // either the zero-penalty options (2-3 of them), or every open slot when
  // none are zero-penalty. Null outside of the "placing" phase.
  placementOptions: number[] | null;
  // Tracks equal-bid ties (including $0/$0) per player id — requeued once,
  // forced to a coin flip the second time it happens on the same player.
  tieCounts: Record<number, number>;
  // Set only during the "auto-awarding" phase — the player being handed over
  // right now, and who is receiving them.
  autoAward: AutoAward | null;
  history: HistoryEntry[];
  // Which sides are people. A people side chooses where a won player goes
  // (when there's a real choice); a CPU side is auto-placed. "user" alone is
  // the CPU game; both sides is head-to-head, where "user" is the match host
  // and "cpu" is the guest — see flipPerspective for showing the guest's view.
  humans: Side[];
  // The side currently choosing a slot during "placing" (whose pendingEntry it is).
  pendingSide: Side | null;
  /** CPU difficulty: easy, medium, or hard. Defaults to medium. */
  difficulty: CpuDifficulty;
  /** Extra players from the full pool, used as replacements when both sides pass. */
  reservePool?: Player[];
}

export function openSlots(roster: Roster): number {
  return roster.filter((s) => s === null).length;
}

export function openSlotIndexes(roster: Roster): number[] {
  const idx: number[] = [];
  roster.forEach((s, i) => {
    if (s === null) idx.push(i);
  });
  return idx;
}

// Picks the least-penalty slot among a set of candidate indexes, breaking
// ties randomly. Shared by CPU auto-placement, free end-of-draft transfers,
// and the user's placement countdown running out.
function pickBestSlot(positions: string[], candidates: number[]): number {
  let bestPenalty = Infinity;
  for (const idx of candidates) {
    const penalty = penaltyForSlot(positions, idx);
    if (penalty < bestPenalty) bestPenalty = penalty;
  }
  const tied = candidates.filter((idx) => penaltyForSlot(positions, idx) === bestPenalty);
  return tied[Math.floor(random(`slot:${positions.join("/")}`) * tied.length)];
}

// Picks the open slot that costs this player the least position penalty,
// random among ties. Used to auto-place CPU picks and free transfers.
export function bestSlotForPosition(positions: string[], roster: Roster): number {
  const open = openSlotIndexes(roster);
  return open.length === 0 ? -1 : pickBestSlot(positions, open);
}

// Same "least penalty, random among ties" rule, restricted to a specific set
// of slots — used when the user's placement countdown expires.
export function pickSlotFromOptions(positions: string[], options: number[]): number {
  return pickBestSlot(positions, options);
}

// The zero-penalty ("optimal") open slots for a player's eligible positions.
export function optimalOpenSlots(positions: string[], roster: Roster): number[] {
  return openSlotIndexes(roster).filter((idx) => penaltyForSlot(positions, idx) === 0);
}

export function canUserBid(state: DraftState): boolean {
  // Both rosters always have an open slot while bidding is in progress (see
  // drawNextPlayer) — the only reason the user can't act is being broke,
  // in which case they auto-bid $0 rather than choosing anything.
  return state.phase === "bidding" && state.userBudget >= 1;
}

export function createDraft(category: CategoryId | string, players: Player[], humans: Side[] = ["user"]): DraftState {
  // Use the unified pool resolver so both standard categories and daily
  // theme IDs work (multiplayer matches can use either).
  const queue = drawPool(category);
  const [currentPlayer = null, ...rest] = queue;
  return {
    category,
    pool: queue,
    queue: rest,
    currentPlayer,
    userBudget: STARTING_BUDGET,
    cpuBudget: STARTING_BUDGET,
    userRoster: Array(ROSTER_SIZE).fill(null),
    cpuRoster: Array(ROSTER_SIZE).fill(null),
    phase: "bidding",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history: [],
    humans,
    pendingSide: null,
    difficulty: "medium",
  };
}

/** Create a draft from a pre-filtered player pool (e.g. daily themed drafts).
 *  When preserveOrder is true, the pool is used as-is (for challenge links). */
export function createDraftFromPool(category: CategoryId | string, pool: Player[], humans: Side[] = ["user"], preserveOrder = false, difficulty: CpuDifficulty = "medium"): DraftState {
  const queue = preserveOrder ? pool.slice(0, 10) : drawFromPool(pool);
  const [currentPlayer = null, ...rest] = queue;
  return {
    category,
    pool: queue,
    queue: rest,
    currentPlayer,
    userBudget: STARTING_BUDGET,
    cpuBudget: STARTING_BUDGET,
    userRoster: Array(ROSTER_SIZE).fill(null),
    cpuRoster: Array(ROSTER_SIZE).fill(null),
    phase: "bidding",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history: [],
    humans,
    pendingSide: null,
    difficulty,
  };
}

// A broke side can't choose to pass — it automatically bids $0 on every
// remaining player, and can still win one for free if uncontested.
function normalizeAction(action: BidAction, budget: number): { passed: boolean; bid: number } {
  if (budget <= 0) return { passed: false, bid: 0 };
  if (action.passed) return { passed: true, bid: 0 };
  return { passed: false, bid: Math.max(0, Math.min(Math.round(action.amount), budget)) };
}

// The CPU game: the user's action against the CPU bidder.
export function submitUserAction(state: DraftState, action: BidAction): DraftState {
  if (state.phase !== "bidding" || !state.currentPlayer) return state;
  // Pool average helps the CPU judge how good this player is relative to what's left
  const poolAvgRating = state.pool.length > 0
    ? state.pool.reduce((sum, p) => sum + p.rating, 0) / state.pool.length
    : undefined;
  const cpuDecision = getCpuBid({
    player: state.currentPlayer,
    budget: state.cpuBudget,
    slotsRemaining: openSlots(state.cpuRoster),
    opponentSlotsRemaining: openSlots(state.userRoster),
    opponentBudget: state.userBudget,
    poolAvgRating,
    cpuRoster: state.cpuRoster,
    category: state.category,
    difficulty: state.difficulty,
  });
  const cpuAction: BidAction = cpuDecision.passed ? { passed: true } : { passed: false, amount: cpuDecision.amount };
  return resolveRound(state, action, cpuAction);
}

// Resolves one blind round from both sides' actions. Head-to-head calls this
// directly (on the server, once both bids are in); the CPU game calls it
// through submitUserAction.
export function resolveRound(state: DraftState, userAction: BidAction, cpuAction: BidAction): DraftState {
  if (state.phase !== "bidding" || !state.currentPlayer) return state;
  const player = state.currentPlayer;

  const u = normalizeAction(userAction, state.userBudget);
  const c = normalizeAction(cpuAction, state.cpuBudget);
  const userPassed = u.passed;
  const userBid = u.bid;
  const cpuPassed = c.passed;
  const cpuBid = c.bid;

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
      winner = random(`flip:${player.id}`) < 0.5 ? "user" : "cpu";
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
    if (timesTied >= 2) {
      coinFlip = true;
      winner = random(`flip:${player.id}`) < 0.5 ? "user" : "cpu";
      amountPaid = winner === "user" ? userBid : cpuBid;
    }
  } else if (userBid > cpuBid) {
    winner = "user";
    amountPaid = userBid;
  } else {
    winner = "cpu";
    amountPaid = cpuBid;
  }

  const reveal: RevealInfo = { player, userBid, cpuBid, userPassed, cpuPassed, winner, amountPaid, tie, coinFlip };
  const history = [...state.history, { ...reveal, round: state.history.length + 1, autoAwarded: false }];

  if (winner !== null) {
    const isUser = winner === "user";
    const roster = isUser ? state.userRoster : state.cpuRoster;
    const entry: RosterEntry = {
      player,
      paid: amountPaid,
      userBid,
      cpuBid,
      ...(userPassed ? { userPassed: true as const } : {}),
      ...(cpuPassed ? { cpuPassed: true as const } : {}),
    };
    const budgets = isUser
      ? { userBudget: state.userBudget - amountPaid }
      : { cpuBudget: state.cpuBudget - amountPaid };
    const withRoster = (next: Roster) => (isUser ? { userRoster: next } : { cpuRoster: next });

    // A CPU side is auto-placed in its least-penalty slot.
    if (!state.humans.includes(winner)) {
      const next = [...roster];
      next[bestSlotForPosition(player.positions, next)] = entry;
      return {
        ...state,
        ...withRoster(next),
        ...budgets,
        phase: "revealing",
        reveal,
        pendingEntry: null,
        placementOptions: null,
        pendingSide: null,
        tieCounts,
        history,
      };
    }

    const optimal = optimalOpenSlots(player.positions, roster);
    const openIdx = openSlotIndexes(roster);

    // Nothing to actually decide: either this is the only open slot left, or
    // exactly one slot is a zero-penalty fit — place immediately, no prompt.
    if (openIdx.length === 1 || optimal.length === 1) {
      const next = [...roster];
      next[openIdx.length === 1 ? openIdx[0] : optimal[0]] = entry;
      return {
        ...state,
        ...withRoster(next),
        ...budgets,
        phase: "revealing",
        reveal,
        pendingEntry: null,
        placementOptions: null,
        pendingSide: null,
        tieCounts,
        history,
      };
    }

    // Multiple zero-penalty slots: choose among just those. Zero zero-penalty
    // slots: choose among every open slot instead, with the penalty for each
    // shown so the choice is informed.
    const placementOptions = optimal.length >= 2 ? optimal : openIdx;
    return {
      ...state,
      ...budgets,
      phase: "revealing",
      reveal,
      pendingEntry: entry,
      placementOptions,
      pendingSide: winner,
      tieCounts,
      history,
    };
  }

  return { ...state, phase: "revealing", reveal, pendingEntry: null, placementOptions: null, tieCounts, history };
}

function finishDraft(state: DraftState): DraftState {
  return {
    ...state,
    queue: [],
    phase: "done",
    currentPlayer: null,
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    autoAward: null,
  };
}

// Hands the head of the queue to `side` as a free transfer and stops there,
// staying in the "auto-awarding" phase so the UI can show that one player
// before the next is called for. The draft finishes once the queue runs dry.
function awardFreePlayer(state: DraftState, side: Side): DraftState {
  const [next, ...rest] = state.queue;
  if (!next) return finishDraft(state);

  const roster = [...(side === "cpu" ? state.cpuRoster : state.userRoster)];
  const slotIdx = bestSlotForPosition(next.positions, roster);
  // No room left for them — the pool is sized so this shouldn't happen, but
  // ending the draft beats writing to a -1 slot index.
  if (slotIdx < 0) return finishDraft(state);
  roster[slotIdx] = { player: next, paid: 0, userBid: 0, cpuBid: 0, auto: true };

  return {
    ...state,
    userRoster: side === "user" ? roster : state.userRoster,
    cpuRoster: side === "cpu" ? roster : state.cpuRoster,
    queue: rest,
    phase: "auto-awarding",
    currentPlayer: null,
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    autoAward: { player: next, side },
    history: [
      ...state.history,
      {
        player: next,
        userBid: 0,
        cpuBid: 0,
        userPassed: side !== "user",
        cpuPassed: side !== "cpu",
        winner: side,
        amountPaid: 0,
        tie: false,
        coinFlip: false,
        round: state.history.length + 1,
        autoAwarded: true,
      },
    ],
  };
}

function drawNextPlayer(state: DraftState): DraftState {
  let queue = state.queue;
  // No winner: either a tied bid ($X vs $X) or a mutual pass.
  // Tied bids → re-queue (they both wanted the player, just couldn't agree on price).
  // Double pass → player is DROPPED. Both sides said "I don't want this player."
  //   Dropping the player rewards decisive bidding and prevents pass stalemates.
  //   A replacement is drawn from the reserve pool if one exists.
  if (state.reveal?.winner === null && state.currentPlayer) {
    const bothPassed = state.reveal?.userPassed && state.reveal?.cpuPassed;
    if (bothPassed && state.reservePool && state.reservePool.length > 0) {
      // Drop the player entirely — pull a replacement from reserve.
      // Only in regular drafts that have a reserve pool. Weekly challenges
      // and seeded drafts have no reserve (fixed 10-player pool for fairness),
      // so they fall through to the re-queue path below.
      const [replacement, ...restReserve] = state.reservePool;
      queue = [...queue, replacement];
      state = { ...state, reservePool: restReserve };
    } else {
      // Tied bids, or no reserve available → back of the queue.
      // Second tie on the same player forces a coin flip (handled in resolveBid).
      queue = [...queue, state.currentPlayer];
    }
  }

  const userOpen = openSlots(state.userRoster);
  const cpuOpen = openSlots(state.cpuRoster);

  if (userOpen === 0 && cpuOpen === 0) {
    return finishDraft(state);
  }

  if (userOpen === 0 || cpuOpen === 0) {
    // One roster just filled up. The pool always has exactly enough players
    // for both 5-man rosters, so whatever's left in the queue is exactly
    // enough to fill the other side's remaining slots — hand them over for
    // free instead of running pointless uncontested bidding rounds. They go
    // one at a time (see awardFreePlayer) so the receiving side's roster is
    // visibly assembled rather than jumping straight to the results screen.
    return awardFreePlayer({ ...state, queue }, userOpen === 0 ? "cpu" : "user");
  }

  const [next, ...rest] = queue;
  return { ...state, currentPlayer: next, queue: rest, phase: "bidding", reveal: null, pendingEntry: null, placementOptions: null, autoAward: null };
}

// Called once the bid-reveal animation has finished playing.
export function advanceAfterReveal(state: DraftState): DraftState {
  if (state.phase !== "revealing") return state;
  if (state.pendingEntry && state.pendingSide) {
    return { ...state, phase: "placing" };
  }
  return drawNextPlayer(state);
}

// Called once the current free transfer has been on screen long enough.
// Awards the next player, or ends the draft if that was the last one.
export function awardNextFreePlayer(state: DraftState): DraftState {
  if (state.phase !== "auto-awarding" || !state.autoAward) return state;
  return awardFreePlayer(state, state.autoAward.side);
}

// Places the pending player for whichever side is choosing (pendingSide).
export function placeUserPick(state: DraftState, slotIndex: number): DraftState {
  if (state.phase !== "placing" || !state.pendingEntry || !state.pendingSide) return state;
  if (!state.placementOptions?.includes(slotIndex)) return state;
  const isUser = state.pendingSide === "user";
  const roster = isUser ? state.userRoster : state.cpuRoster;
  if (roster[slotIndex] !== null) return state;

  const next = [...roster];
  next[slotIndex] = state.pendingEntry;
  return drawNextPlayer({
    ...state,
    ...(isUser ? { userRoster: next } : { cpuRoster: next }),
    pendingEntry: null,
    placementOptions: null,
    pendingSide: null,
  });
}

/**
 * Settles everything that needs no decision: plays through the reveal and any
 * free end-of-draft transfers, stopping at the next point a person has to act
 * (a bid or a placement) or at the end of the draft. The server uses this;
 * the CPU game steps through these phases one at a time for its animations.
 */
export function settle(state: DraftState): DraftState {
  let s = state;
  for (let guard = 0; guard < 50; guard++) {
    if (s.phase === "revealing") s = advanceAfterReveal(s);
    else if (s.phase === "auto-awarding") s = awardNextFreePlayer(s);
    else break;
  }
  return s;
}

/** Same draft, seen from the other side: "user" and "cpu" swap everywhere. */
export function flipPerspective(state: DraftState): DraftState {
  const side = (x: Side | null): Side | null => (x === null ? null : x === "user" ? "cpu" : "user");
  const entry = (e: RosterEntry | null): RosterEntry | null => {
    if (!e) return null;
    const { userPassed, cpuPassed, ...rest } = e;
    return {
      ...rest,
      userBid: e.cpuBid,
      cpuBid: e.userBid,
      ...(cpuPassed ? { userPassed: true as const } : {}),
      ...(userPassed ? { cpuPassed: true as const } : {}),
    };
  };
  const reveal = <T extends RevealInfo>(r: T): T => ({
    ...r,
    userBid: r.cpuBid,
    cpuBid: r.userBid,
    userPassed: r.cpuPassed,
    cpuPassed: r.userPassed,
    winner: side(r.winner),
    // Only present on sealed-list rounds that dropped a bid.
    ...(r.cpuDropped !== undefined || r.userDropped !== undefined
      ? { userDropped: r.cpuDropped, cpuDropped: r.userDropped }
      : {}),
  });
  return {
    ...state,
    userBudget: state.cpuBudget,
    cpuBudget: state.userBudget,
    userRoster: state.cpuRoster.map(entry),
    cpuRoster: state.userRoster.map(entry),
    reveal: state.reveal ? reveal(state.reveal) : null,
    pendingEntry: entry(state.pendingEntry),
    pendingSide: side(state.pendingSide),
    autoAward: state.autoAward ? { ...state.autoAward, side: side(state.autoAward.side) as Side } : null,
    history: state.history.map(reveal),
    humans: state.humans.map((h) => side(h) as Side),
  };
}

export function isDraftComplete(state: DraftState): boolean {
  return state.phase === "done";
}
