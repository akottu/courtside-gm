import { TRAIT_KIND, type XFactorState } from "./xfactor";
import { drawFromPool } from "./categories";
import {
  CPU_TIER_IDS,
  getBigRosterCpuBid,
  getCpuBidForEconomy,
  normalizeDifficulty,
  type CpuDifficulty,
  type CpuTier,
} from "./cpu";
import { getDraftRules, type DraftRules, type DraftRulesId } from "./draftRules";
import { CategoryId, Player, ROSTER_SIZE, Roster, RosterEntry, STARTING_BUDGET, Side } from "./types";
import { random } from "./rng";

export type DraftPhase = "nominating" | "bidding" | "revealing" | "placing" | "auto-awarding" | "done";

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
  // Sunk Cost only: what the losing side spent on a bid it lost (all-pay).
  lostBid?: number;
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
  /**
   * Roster rules (slot count, labels, position penalties). Missing means the
   * standard 5-man game, so saved and in-flight head-to-head states still work.
   */
  rules?: DraftRulesId;
  /**
   * The budget each side nominally starts with in this mode (Full GM $100,
   * Blacktop $15). The CPU scales its bidding to it. Missing means $25.
   */
  economyBudget?: number;
  /**
   * Nomination mode only: the two sides take turns choosing who goes up for
   * bid. `next` nominates next (during "nominating", it's their pick now);
   * `by` nominated the player currently up; `hold` is players who just went
   * unsold (a tie or both passing), who can't be nominated again until
   * everyone else left has been.
   */
  nomination?: { next: Side; by: Side | null; hold: number[] };
  /**
   * Sunk Cost: an all-pay auction. A bid you lose is still spent. A tie
   * refunds both (the player goes to the back); a second tie is a coin
   * flip where only the winner pays.
   */
  allPay?: boolean;
  /**
   * Second Price (a Vickrey auction): the top bid wins but pays the
   * runner-up's bid. Winning against a pass costs $1 (or nothing on a $0 bid).
   */
  secondPrice?: boolean;
  /**
   * Downhill: every bid must be lower than that side's last bid ($0 is always
   * allowed; passing doesn't count). Holds each side's last bid, null before
   * its first.
   */
  downhill?: { user: number | null; cpu: number | null };
  /** Package Deal: each stand-in player id's real pair of players (lib/packageDeal). */
  packages?: Record<number, [Player, Player]>;
  /** X-Factor (Custom Games only): every pool player's trait and its chance per game (lib/xfactor). */
  xfactor?: XFactorState;
}

export function rulesOf(state: Pick<DraftState, "rules">): DraftRules {
  return getDraftRules(state.rules);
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
// ties randomly (standard) or by lowest slot (Full GM). Shared by CPU
// auto-placement, free end-of-draft transfers, and the user's placement
// countdown running out.
function pickBestSlot(
  positions: string[],
  candidates: number[],
  rules: DraftRules = getDraftRules("standard"),
): number {
  let bestPenalty = Infinity;
  for (const idx of candidates) {
    const penalty = rules.penalty(positions, idx);
    if (penalty < bestPenalty) bestPenalty = penalty;
  }
  const tied = candidates.filter((idx) => rules.penalty(positions, idx) === bestPenalty);
  if (rules.slotTieBreak === "first") return Math.min(...tied);
  return tied[Math.floor(random(`slot:${positions.join("/")}`) * tied.length)];
}

// Picks the open slot that costs this player the least position penalty,
// random among ties. Used to auto-place CPU picks and free transfers.
export function bestSlotForPosition(positions: string[], roster: Roster, rules?: DraftRules): number {
  const open = openSlotIndexes(roster);
  return open.length === 0 ? -1 : pickBestSlot(positions, open, rules);
}

// Same "least penalty, random among ties" rule, restricted to a specific set
// of slots — used when the user's placement countdown expires.
export function pickSlotFromOptions(positions: string[], options: number[], rules?: DraftRules): number {
  return pickBestSlot(positions, options, rules);
}

// The zero-penalty ("optimal") open slots for a player's eligible positions.
export function optimalOpenSlots(
  positions: string[],
  roster: Roster,
  rules: DraftRules = getDraftRules("standard"),
): number[] {
  return openSlotIndexes(roster).filter((idx) => rules.penalty(positions, idx) === 0);
}

export function canUserBid(state: DraftState): boolean {
  // Both rosters always have an open slot while bidding is in progress (see
  // drawNextPlayer) — the only reason the user can't act is being broke,
  // in which case they auto-bid $0 rather than choosing anything.
  return state.phase === "bidding" && state.userBudget >= 1;
}

export function createDraft(category: CategoryId | string, players: Player[], humans: Side[] = ["user"]): DraftState {
  // Draw from the provided players (which may be pre-filtered for stars/scrubs).
  const queue = drawFromPool(players);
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
export function createDraftFromPool(
  category: CategoryId | string,
  pool: Player[],
  humans: Side[] = ["user"],
  preserveOrder = false,
  difficulty: CpuDifficulty = "medium",
): DraftState {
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

export interface ModeDraftOptions {
  category: string;
  /** The exact players to draft, in presentation order (already drawn and shuffled). */
  pool: Player[];
  difficulty: CpuDifficulty;
  rules?: DraftRulesId;
  userBudget?: number;
  cpuBudget?: number;
  /** The mode's standard starting budget, if it differs from cpuBudget. */
  economyBudget?: number;
}

/**
 * A CPU draft for an alternative mode (Gauntlet, Deficit, Blacktop, Full GM…).
 * Same engine as the standard game — passes, tie re-queues, coin flips,
 * least-penalty placement, free end-of-draft transfers and the final
 * re-optimization — with the mode's own roster rules and budgets.
 */
export function createModeDraft(opts: ModeDraftOptions): DraftState {
  const rules = getDraftRules(opts.rules);
  const [currentPlayer = null, ...rest] = opts.pool;
  return {
    category: opts.category,
    pool: opts.pool,
    queue: rest,
    currentPlayer,
    userBudget: opts.userBudget ?? STARTING_BUDGET,
    cpuBudget: opts.cpuBudget ?? STARTING_BUDGET,
    userRoster: Array(rules.rosterSize).fill(null),
    cpuRoster: Array(rules.rosterSize).fill(null),
    phase: "bidding",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    tieCounts: {},
    autoAward: null,
    history: [],
    humans: ["user"],
    pendingSide: null,
    difficulty: opts.difficulty,
    rules: rules.id,
    economyBudget: opts.economyBudget ?? opts.cpuBudget ?? STARTING_BUDGET,
  };
}

// A broke side can't choose to pass — it automatically bids $0 on every
// remaining player, and can still win one for free if uncontested.
function normalizeAction(action: BidAction, budget: number): { passed: boolean; bid: number } {
  if (budget <= 0) return { passed: false, bid: 0 };
  if (action.passed) return { passed: true, bid: 0 };
  return { passed: false, bid: Math.max(0, Math.min(Math.round(action.amount), budget)) };
}

/**
 * Sunk Cost (all-pay): a lost bid is gone, so the CPU plays it like the
 * textbook all-pay auction. It sizes up what the player is worth to itself
 * (v, its normal bid) and to the opponent (w, the same estimate from their
 * side). With the edge (v ≥ w) it bids at random up to w; without it, it
 * usually sits out and otherwise bids at random up to v. So nobody can
 * count on its bid, and it never throws good money after a player the other
 * side wants more. Weaker CPUs play it looser and overpay.
 */
function allPayShade(state: DraftState, normal: number, difficulty: CpuDifficulty | undefined): BidAction {
  const player = state.currentPlayer!;
  const levels: Record<string, number> = {
    rookie: 0,
    easy: 0,
    pro: 1,
    starter: 2,
    medium: 2,
    "all-star": 3,
    superstar: 4,
    hard: 4,
    "hall-of-fame": 5,
    legend: 6,
  };
  const level = levels[difficulty ?? "starter"] ?? 2;
  const v = normal;
  const theirs = cpuActionFor({ ...flipPerspective(state), allPay: false }, difficulty);
  const w = theirs.passed ? 0 : theirs.amount;
  const r1 = random(`allpay-go:${player.id}:${state.history.length}`);
  const r2 = random(`allpay-amt:${player.id}:${state.history.length}`);
  // Looser play at the low end: overbid a little and join fights it shouldn't.
  const sloppy = (6 - level) / 6;
  let amount: number;
  if (w <= 0)
    amount = 1; // they don't want him: the cheapest win
  else if (v >= w) amount = Math.ceil(r2 * w) + 1;
  else if (r1 < v / w + sloppy * 0.3) amount = Math.ceil(r2 * v);
  else return { passed: true };
  amount = Math.round(amount * (1 + sloppy * 0.4));
  return { passed: false, amount: Math.max(1, Math.min(amount, state.userBudget + 1, state.cpuBudget)) };
}

/**
 * What the CPU side bids on the current player. Bots that play as the user
 * use it on a flipped state (flipPerspective) with their own difficulty.
 */
export function cpuActionFor(state: DraftState, difficulty: CpuDifficulty | undefined = state.difficulty): BidAction {
  if (!state.currentPlayer) return { passed: true };
  // Pool average helps the CPU judge how good this player is relative to what's left
  const poolAvgRating =
    state.pool.length > 0 ? state.pool.reduce((sum, p) => sum + p.rating, 0) / state.pool.length : undefined;
  const rules = rulesOf(state);
  const bidParams = {
    player: state.currentPlayer,
    budget: state.cpuBudget,
    slotsRemaining: openSlots(state.cpuRoster),
    opponentSlotsRemaining: openSlots(state.userRoster),
    opponentBudget: state.userBudget,
    poolAvgRating,
    cpuRoster: state.cpuRoster,
    category: state.category,
    difficulty,
    slotPenalty: rules.penalty,
  };
  const cpuDecision = rules.slotWeights
    ? getBigRosterCpuBid(bidParams, {
        slotWeights: rules.slotWeights,
        remaining: [state.currentPlayer, ...state.queue],
      })
    : getCpuBidForEconomy(bidParams, {
        startingBudget: state.economyBudget ?? STARTING_BUDGET,
        rosterSize: rules.rosterSize,
      });
  if (cpuDecision.passed) return { passed: true };
  // X-Factor: a likely buff makes a player worth a bit more, a likely nerf less.
  let amount = cpuDecision.amount;
  const trait = state.xfactor?.traits[state.currentPlayer.id];
  if (trait) {
    const kind = TRAIT_KIND[trait.id];
    const factor = kind === "buff" ? 1 + trait.chance * 0.004 : kind === "nerf" ? 1 - trait.chance * 0.006 : 1;
    amount = Math.max(1, Math.min(state.cpuBudget, Math.round(amount * factor)));
  }
  if (state.allPay) return allPayShade(state, amount, difficulty);
  if (state.downhill) return downhillPlan(state, amount, difficulty);
  // Second Price: you only pay the other bid, so the best play is to bid what
  // a player is really worth. The CPU's normal bid is shaded below that, so
  // it bids a bit more here.
  if (state.secondPrice)
    return { passed: false, amount: Math.max(1, Math.min(state.cpuBudget, Math.round(amount * 1.2))) };
  return { passed: false, amount };
}

// The CPU game: the user's action against the CPU bidder.
export function submitUserAction(state: DraftState, action: BidAction): DraftState {
  if (state.phase !== "bidding" || !state.currentPlayer) return state;
  return resolveRound(state, action, cpuActionFor(state));
}

/**
 * The CPU in Downhill. Every real bid becomes a ceiling, but a $0 bid is
 * free and doesn't count. So a sharp CPU only spends its ceiling on players
 * worth it: when better players are still to come than this one (enough of
 * them to fill its open spots), it bids $0 instead, keeping its ceiling high
 * for them and maybe getting this one free. The bottom tiers don't plan
 * ahead; they just bid what they'd normally bid, held to their ceiling.
 */
function downhillPlan(state: DraftState, amount: number, difficulty: CpuDifficulty | undefined): BidAction {
  const cap = downhillCap(state, "cpu");
  const level = CPU_TIER_IDS.indexOf(normalizeDifficulty(difficulty ?? "starter") as CpuTier);
  const player = state.currentPlayer;
  if (player && level >= 2) {
    const open = openSlots(state.cpuRoster);
    // Better players still to come, counting only those the opponent can't simply take all of.
    const better = state.queue.filter((p) => p.rating > player.rating + (level >= 4 ? 0 : 2)).length;
    if (better >= open && open > 1) return { passed: false, amount: 0 };
  }
  return { passed: false, amount: Math.min(amount, cap) };
}

/** Downhill: the most a side may bid now (one under its last real bid; $0 always works). */
export function downhillCap(state: Pick<DraftState, "downhill">, side: Side): number {
  const last = state.downhill?.[side];
  return last === null || last === undefined ? Infinity : Math.max(0, last - 1);
}

function downhillClamp(state: DraftState, side: Side, action: BidAction): BidAction {
  if (!state.downhill || action.passed) return action;
  return { passed: false, amount: Math.min(action.amount, downhillCap(state, side)) };
}

// Resolves one blind round from both sides' actions. Head-to-head calls this
// directly (on the server, once both bids are in); the CPU game calls it
// through submitUserAction.
export function resolveRound(state: DraftState, userAction: BidAction, cpuAction: BidAction): DraftState {
  const next = resolveBids(state, userAction, cpuAction);
  if (!state.downhill || next === state) return next;
  // Downhill: a real bid becomes that side's new ceiling; passes and $0 bids don't count.
  const last = (side: Side, action: BidAction, budget: number) => {
    const a = downhillClamp(state, side, action);
    const amount = a.passed ? 0 : Math.min(a.amount, budget);
    return amount > 0 ? amount : (state.downhill?.[side] ?? null);
  };
  return {
    ...next,
    downhill: {
      user: last("user", userAction, state.userBudget),
      cpu: last("cpu", cpuAction, state.cpuBudget),
    },
  };
}

function resolveBids(state: DraftState, userAction: BidAction, cpuAction: BidAction): DraftState {
  if (state.phase !== "bidding" || !state.currentPlayer) return state;
  const player = state.currentPlayer;

  const u = normalizeAction(downhillClamp(state, "user", userAction), state.userBudget);
  const c = normalizeAction(downhillClamp(state, "cpu", cpuAction), state.cpuBudget);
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

  // Second Price: the winner pays the runner-up's bid instead of their own.
  if (state.secondPrice && winner !== null && !tie) {
    const own = winner === "user" ? userBid : cpuBid;
    const otherPassed = winner === "user" ? cpuPassed : userPassed;
    const other = winner === "user" ? cpuBid : userBid;
    amountPaid = otherPassed ? Math.min(1, own) : other;
  }

  // Sunk Cost: whoever was outbid still pays their bid (not on a coin flip,
  // which only happens after a tie, and not on a pass).
  const loserBid =
    state.allPay && winner !== null && !coinFlip
      ? winner === "user"
        ? cpuPassed
          ? 0
          : cpuBid
        : userPassed
          ? 0
          : userBid
      : 0;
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
    ...(loserBid > 0 ? { lostBid: loserBid } : {}),
  };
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
      ? { userBudget: state.userBudget - amountPaid, cpuBudget: state.cpuBudget - loserBid }
      : { cpuBudget: state.cpuBudget - amountPaid, userBudget: state.userBudget - loserBid };
    const withRoster = (next: Roster) => (isUser ? { userRoster: next } : { cpuRoster: next });

    // Coin-flip wins: defer roster placement until the animation finishes
    // so the player doesn't appear on the roster before the flip reveals.
    if (coinFlip) {
      return {
        ...state,
        ...budgets,
        phase: "revealing",
        reveal,
        pendingEntry: entry,
        placementOptions: null,
        pendingSide: winner,
        tieCounts,
        history,
      };
    }

    // All sides auto-placed in their least-penalty slot — no manual placing phase.
    const next = [...roster];
    next[bestSlotForPosition(player.positions, next, rulesOf(state))] = entry;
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

  return { ...state, phase: "revealing", reveal, pendingEntry: null, placementOptions: null, tieCounts, history };
}

/**
 * Reoptimize a roster so players are in their globally best positions.
 * During the draft, greedy placement can be suboptimal (e.g. a PG/SG takes PG
 * early, then a pure PG later gets stuck at SG). This fixes that at the end.
 */
export function reoptimizeRoster(roster: Roster, rules: DraftRules = getDraftRules("standard")): Roster {
  return rules.reoptimize(roster);
}

function finishDraft(state: DraftState): DraftState {
  const rules = rulesOf(state);
  return {
    ...state,
    // Reoptimize both rosters for globally best positions
    userRoster: reoptimizeRoster(state.userRoster, rules),
    cpuRoster: reoptimizeRoster(state.cpuRoster, rules),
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
  const slotIdx = bestSlotForPosition(next.positions, roster, rulesOf(state));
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
  // Both cases → back of the queue. On the second appearance of the same
  // player, resolveBid forces a coin flip so they always get drafted.
  // This keeps the pool fixed at 10 players and the order deterministic
  // for weekly challenges.
  if (state.reveal?.winner === null && state.currentPlayer) {
    queue = [...queue, state.currentPlayer];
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

  if (state.nomination) {
    // Unsold players wait until everyone else left has had a turn.
    const unsold = state.reveal?.winner === null && state.currentPlayer;
    const hold = unsold
      ? [...state.nomination.hold.filter((id) => id !== state.currentPlayer!.id), state.currentPlayer!.id]
      : state.nomination.hold;
    return {
      ...state,
      queue,
      currentPlayer: null,
      phase: "nominating",
      reveal: null,
      pendingEntry: null,
      placementOptions: null,
      autoAward: null,
      nomination: { ...state.nomination, by: null, hold },
    };
  }

  const [next, ...rest] = queue;
  return {
    ...state,
    currentPlayer: next,
    queue: rest,
    phase: "bidding",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    autoAward: null,
  };
}

// ── Nomination mode ────────────────────────────────────────────────

/** Turns a fresh draft into a Nomination draft: nobody's up yet, and `first` picks who is. */
export function startNomination(state: DraftState, first: Side): DraftState {
  const all = state.currentPlayer ? [state.currentPlayer, ...state.queue] : state.queue;
  return {
    ...state,
    queue: all,
    currentPlayer: null,
    phase: "nominating",
    nomination: { next: first, by: null, hold: [] },
  };
}

/**
 * Who can be nominated right now: everyone left, except players who just
 * went unsold. Once only those are left, they're back in.
 */
export function nominatable(state: DraftState): Player[] {
  if (!state.nomination) return [];
  const fresh = state.queue.filter((p) => !state.nomination!.hold.includes(p.id));
  return fresh.length > 0 ? fresh : state.queue;
}

/** `side` puts a player up for bid; the other side nominates next time. */
export function nominate(state: DraftState, side: Side, playerId: number): DraftState {
  if (state.phase !== "nominating" || !state.nomination || state.nomination.next !== side) return state;
  const player = nominatable(state).find((p) => p.id === playerId);
  if (!player) return state;
  return {
    ...state,
    currentPlayer: player,
    queue: state.queue.filter((p) => p.id !== playerId),
    phase: "bidding",
    nomination: {
      next: side === "user" ? "cpu" : "user",
      by: side,
      hold: state.nomination.hold.filter((id) => id !== playerId),
    },
  };
}

/**
 * Who the CPU side nominates. With at least as much money as its opponent it
 * puts up the player it wants most; short on money, it puts up whoever the
 * opponent wants most and it wants least, to drain their budget.
 */
export function cpuNominationFor(
  state: DraftState,
  difficulty: CpuDifficulty | undefined = state.difficulty,
): Player | null {
  const options = nominatable(state);
  if (options.length === 0) return null;
  const valueOf = (s: DraftState, p: Player) => {
    const a = cpuActionFor(
      { ...s, phase: "bidding", currentPlayer: p, queue: s.queue.filter((q) => q.id !== p.id) },
      difficulty,
    );
    return a.passed ? 0 : a.amount + p.rating / 100;
  };
  const flipped = flipPerspective(state);
  const rich = state.cpuBudget >= state.userBudget;
  let best = options[0];
  let bestScore = -Infinity;
  for (const p of options) {
    const mine = valueOf(state, p);
    const theirs = valueOf(flipped, p);
    const score = (rich ? mine + theirs * 0.3 : theirs - mine * 0.4) + random(`nominate:${p.id}`) * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Out of time to nominate: the best-rated player who can be. */
export function autoNomination(state: DraftState): Player | null {
  return [...nominatable(state)].sort((a, b) => b.rating - a.rating)[0] ?? null;
}

// Called once the bid-reveal animation has finished playing.
export function advanceAfterReveal(state: DraftState): DraftState {
  if (state.phase !== "revealing") return state;
  if (state.pendingEntry && state.pendingSide) {
    // Coin-flip deferred placement: auto-place now that the animation is done.
    if (state.reveal?.coinFlip) {
      const isUser = state.pendingSide === "user";
      const roster = [...(isUser ? state.userRoster : state.cpuRoster)];
      roster[bestSlotForPosition(state.pendingEntry.player.positions, roster, rulesOf(state))] = state.pendingEntry;
      const withRoster = isUser ? { userRoster: roster } : { cpuRoster: roster };
      return drawNextPlayer({ ...state, ...withRoster, pendingEntry: null, pendingSide: null });
    }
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
    ...(state.downhill ? { downhill: { user: state.downhill.cpu, cpu: state.downhill.user } } : {}),
    ...(state.nomination
      ? {
          nomination: { ...state.nomination, next: side(state.nomination.next) as Side, by: side(state.nomination.by) },
        }
      : {}),
  };
}

export function isDraftComplete(state: DraftState): boolean {
  return state.phase === "done";
}
