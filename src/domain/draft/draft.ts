import { TRAIT_KIND, type XFactorState } from "@/domain/modes/xfactor";
import { luxuryView } from "@/domain/modes/luxuryTax";
import type { WarState } from "@/domain/modes/biddingWar";
import { STEAL_CPU_VALUE, type StealOffer, type StealState } from "@/domain/modes/steal";
import type { MulliganOffer, MulliganState } from "@/domain/modes/mulligan";
import { marketAfterSale, marketView, type MarketState } from "@/domain/modes/stockMarket";
import { tagPrice, type Tags } from "@/domain/modes/franchiseTag";
import type { PickAuctionState } from "@/domain/modes/pickAuction";
import type { GiveTakeState } from "@/domain/modes/giveAndTake";
import { giveTakeBid } from "@/domain/cpu/giveTakeBrain";
import { drawFromPool } from "@/domain/players/categories";
import {
  brainBid,
  brainCutMove,
  brainHints,
  brainNomination,
  brainPickAuctionPick,
  brainPickBid,
  brainSnakePick,
  brainTag,
  luxuryReachOf,
} from "@/domain/cpu/cpuBrain";
import { isMysteryDraft, withHints, type MysteryHints } from "@/domain/cpu/mysteryBrain";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { getDraftRules, type DraftRules, type DraftRulesId } from "./draftRules";
import { CategoryId, Player, ROSTER_SIZE, Roster, RosterEntry, STARTING_BUDGET, Side } from "@/domain/types";
import { random } from "@/domain/rng";

export type DraftPhase =
  | "nominating"
  | "bidding"
  | "revealing"
  | "placing"
  // Steal: the side that lost a player decides whether to take him (state.steal.offer).
  // Mulligan: the side that lost a player decides whether to redo his sale (state.mulligan.offer).
  | "stealing"
  | "auto-awarding"
  | "done";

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
  /** Pick Auction: the bids tied and the winner had the edge. */
  pickTie?: boolean;
  /** Give and Take: the pair, the better player the winner got and the other player the other side got. */
  given?: { better: Player; worse: Player };
  /** Give and Take: the bids were equal and the winner had more money left. */
  moneyTie?: boolean;
  /** Franchise Tag: he was tagged (by these sides), so the winner paid `price` for a bid of `bid`. */
  tagged?: { by: Side[]; bid: number; price: number };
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
  /** Steal: the other side took him off the winner, for this price. */
  stolen?: { by: Side; price: number };
  /** Mulligan: this side called it, so this sale was cancelled and he went straight back up. */
  mulliganed?: { by: Side };
  /** Nomination: the side that put him up for bid. */
  nominatedBy?: Side;
  /** Mystery: the sides that had bought a hint on him when he sold. */
  hinted?: Side[];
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
   * Snake Draft (src/domain/modes/snakeDraft): no bidding. Each turn's side
   * picks a player and he's theirs; `order` is every pick's side in turn.
   * Built on the nomination turns: a nomination is the pick.
   */
  snake?: { order: Side[] };
  /**
   * You Cut, I Choose (src/domain/modes/cutAndChoose): who cuts, the players
   * they've put in Team A so far, and the board as it was dealt (set once the
   * draft's done, when the queue empties). Built on the nomination turns.
   */
  cut?: { cutter: Side; teamA: number[]; board?: Player[] };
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
   * Luxury Tax (src/domain/modes/luxuryTax): budgets go to the hard cap, and
   * every dollar past the soft cap costs power at the end.
   */
  luxuryTax?: boolean;
  /** Steal (src/domain/modes/steal): steals left, the one on offer and the last one made. */
  steal?: StealState;
  /** Mulligan (src/domain/modes/mulligan): mulligans left, the one on offer, players already redone. */
  mulligan?: MulliganState;
  /** Stock Market (src/domain/modes/stockMarket): opening ratings, trend arrows and every move. */
  market?: MarketState;
  /** Franchise Tag (src/domain/modes/franchiseTag): the player each side tagged (null: not yet). */
  tags?: Tags;
  /**
   * Pick Auction (src/domain/modes/pickAuction): the bidding is for the next
   * pick, not a player. Who wins ties, and the pick being made now.
   */
  pick?: PickAuctionState;
  /** Bidding War (src/domain/modes/biddingWar): the open auction for the player up, null between players. */
  war?: WarState | null;
  /**
   * Downhill: every bid must be lower than that side's last bid ($0 is always
   * allowed; passing doesn't count). Holds each side's last bid, null before
   * its first.
   */
  downhill?: { user: number | null; cpu: number | null };
  /** One-Man Show (src/domain/modes/oneManShow): the power counts its best player double, the rest half. */
  oneManShow?: boolean;
  /** Locker Room (src/domain/modes/lockerRoom): each roster's bonuses count in its power. */
  lockerRoom?: boolean;
  /** Give and Take: each stand-in's pair, one per position (src/domain/modes/giveAndTake). */
  giveTake?: GiveTakeState;
  /** Package Deal: each stand-in player id's real pair of players (src/domain/modes/packageDeal). */
  packages?: Record<number, [Player, Player]>;
  /** X-Factor (Custom Games only): every pool player's trait and its chance per game (src/domain/modes/xfactor). */
  xfactor?: XFactorState;
  /**
   * Which mode this is, when the rules alone can't tell (Deficit, Falling
   * Price, Sealed List, Mystery): the CPU plays each mode's own tiers.
   */
  mode?: string;
  /** Mystery: the hints each side bought on the player up now, and its total spent on hints (src/domain/cpu/mysteryBrain). */
  mysteryHints?: MysteryHints;
}

/** What a sale's history entry keeps of how he came up: who nominated him (Nomination), who'd bought hints (Mystery). */
function saleContext(state: DraftState, playerId: number): Pick<HistoryEntry, "nominatedBy" | "hinted"> {
  const by = state.nomination?.by;
  const hinted = (["user", "cpu"] as Side[]).filter((side) => {
    const m = state.mysteryHints?.[side];
    return m?.playerId === playerId && m.hints.length > 0;
  });
  return { ...(by ? { nominatedBy: by } : {}), ...(hinted.length > 0 ? { hinted } : {}) };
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
/**
 * The same players up for bid in a new order, before anyone's been bid on: a Weekly Challenge try after the first
 * draws the week's ten (the same for everyone) and then shuffles them with its own roll. Unchanged once the draft
 * has begun.
 */
export function reshuffled(state: DraftState): DraftState {
  if (state.history.length > 0 || !state.currentPlayer) return state;
  const players = [state.currentPlayer, ...state.queue];
  for (let i = players.length - 1; i > 0; i--) {
    const j = Math.floor(random("up-next-order") * (i + 1));
    [players[i], players[j]] = [players[j], players[i]];
  }
  const [currentPlayer, ...queue] = players;
  return { ...state, currentPlayer, queue, pool: players };
}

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
  /** The mode, when the rules alone can't tell (see DraftState.mode). */
  mode?: string;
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
    ...(opts.mode ? { mode: opts.mode } : {}),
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
 * What the CPU side bids on the current player (src/domain/cpu/cpuBrain, with each
 * mode's own tiers). Bots that play as the user use it on a flipped state
 * (flipPerspective) with their own difficulty.
 */
export function cpuActionFor(state: DraftState, difficulty: CpuDifficulty | undefined = state.difficulty): BidAction {
  // Give and Take: a bid on the gap between the pair's two players.
  if (state.giveTake) return state.phase === "bidding" ? giveTakeBid(state, difficulty) : { passed: true };
  // Pick Auction: a bid for the next pick, on what the player it would take is worth to it.
  if (state.pick) return state.phase === "bidding" ? brainPickBid(state, difficulty) : { passed: true };
  if (!state.currentPlayer) return { passed: true };
  // Luxury Tax: the CPU bids from the money it's willing to spend, not all it could.
  const level = difficulty ?? "medium";
  const action = state.luxuryTax
    ? clampTo(brainBid(luxuryView(state, "cpu", luxuryReachOf(level)), difficulty), state.cpuBudget)
    : state.market
      ? // Stock Market: the CPU bids on what players should close at.
        brainBid(marketView(state), difficulty)
      : brainBid(state, difficulty);
  // Franchise Tag: on the player it tagged, the CPU pays half, so it can bid up to twice what he's worth to it.
  if (state.tags?.cpu === state.currentPlayer.id) {
    const worth = action.passed ? 1 : action.amount;
    return clampTo({ passed: false, amount: Math.min(state.cpuBudget, worth * 2) }, mostToWin(state));
  }
  if (action.passed) return action;
  // X-Factor: a likely buff makes a player worth a bit more, a likely nerf less.
  const trait = state.xfactor?.traits[state.currentPlayer.id];
  if (!trait) return clampTo(action, mostToWin(state));
  const kind = TRAIT_KIND[trait.id];
  const factor = kind === "buff" ? 1 + trait.chance * 0.004 : kind === "nerf" ? 1 - trait.chance * 0.006 : 1;
  return clampTo(
    { passed: false, amount: Math.max(0, Math.min(state.cpuBudget, Math.round(action.amount * factor))) },
    mostToWin(state),
  );
}

/**
 * The most the CPU side ever needs to bid: one more than the other side can
 * (its money, or in Downhill its cap), which wins outright. Past that it would
 * only be paying for nothing. Against a side with no money, $0 wins.
 */
export function mostToWin(state: DraftState): number {
  if (state.userBudget <= 0) return 0;
  const theirs = state.downhill ? Math.min(state.userBudget, downhillCap(state, "user")) : state.userBudget;
  return theirs + 1;
}

const clampTo = (a: BidAction, most: number): BidAction =>
  a.passed ? a : { passed: false, amount: Math.max(0, Math.min(most, a.amount)) };

// The CPU game: the user's action against the CPU bidder.
export function submitUserAction(state: DraftState, action: BidAction): DraftState {
  if (state.phase !== "bidding" || (!state.currentPlayer && !state.pick)) return state;
  // Mystery: the CPU buys any hints it wants with its own money, then bids on what it knows.
  const s = isMysteryDraft(state) ? withHints(state, "cpu", brainHints(state)) : state;
  return resolveRound(s, action, cpuActionFor(s));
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
  // Pick Auction: the bids are for the next pick; the winner then chooses a player.
  if (state.pick) return resolvePickBids(state, userAction, cpuAction);
  // Give and Take: the winner gets the pair's better player, the other side the other one.
  if (state.giveTake) return resolveGiveTakeBids(state, userAction, cpuAction);
  const resolved = resolveBids(state, userAction, cpuAction);
  // Franchise Tag: a tagged player's price changes (half for his tagger, double for the other GM).
  const sold =
    state.tags && resolved !== state && resolved.reveal?.winner ? priceTaggedSale(state, resolved) : resolved;
  // Stock Market: every sale moves the market.
  const next = state.market && sold !== state && sold.reveal?.winner ? marketAfterSale(sold) : sold;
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

/**
 * Pick Auction: both bids are in for the next pick. The higher pays it (a
 * pass is $0); a tie goes to the side with the edge, which then passes to
 * the other side. The winner's pick comes next, as a nomination.
 */
function resolvePickBids(state: DraftState, userAction: BidAction, cpuAction: BidAction): DraftState {
  if (state.phase !== "bidding" || !state.pick || state.pick.won || !state.nomination) return state;
  const u = normalizeAction(userAction, state.userBudget);
  const c = normalizeAction(cpuAction, state.cpuBudget);
  const edge = state.pick.edge;
  const tie = u.bid === c.bid;
  const side: Side = tie ? edge : u.bid > c.bid ? "user" : "cpu";
  const price = side === "user" ? u.bid : c.bid;
  return {
    ...state,
    ...(side === "user" ? { userBudget: state.userBudget - price } : { cpuBudget: state.cpuBudget - price }),
    phase: "nominating",
    nomination: { ...state.nomination, next: side, by: null },
    pick: {
      edge: tie ? otherSide(edge) : edge,
      won: { side, price, userBid: u.bid, cpuBid: c.bid, userPassed: u.passed, cpuPassed: c.passed, tie },
    },
  };
}

/**
 * Give and Take: both bids are in for the pair up. The higher pays its bid (a
 * pass is $0) and gets the better player; the other side gets the other one
 * for free, both at the pair's position. Equal bids go to the side with more
 * money left, then a coin flip. Every pair is settled the first time: nothing
 * goes back in the queue.
 */
function resolveGiveTakeBids(state: DraftState, userAction: BidAction, cpuAction: BidAction): DraftState {
  if (state.phase !== "bidding" || !state.currentPlayer || !state.giveTake) return state;
  const pair = state.giveTake.pairs[state.currentPlayer.id];
  if (!pair) return state;
  const u = normalizeAction(userAction, state.userBudget);
  const c = normalizeAction(cpuAction, state.cpuBudget);
  let winner: Side;
  let moneyTie = false;
  let coinFlip = false;
  if (u.bid !== c.bid) winner = u.bid > c.bid ? "user" : "cpu";
  else if (state.userBudget !== state.cpuBudget) {
    winner = state.userBudget > state.cpuBudget ? "user" : "cpu";
    moneyTie = true;
  } else {
    winner = random(`give-take-flip:${pair.id}`) < 0.5 ? "user" : "cpu";
    coinFlip = true;
  }
  const price = winner === "user" ? u.bid : c.bid;
  const bids = {
    userBid: u.bid,
    cpuBid: c.bid,
    ...(u.passed ? { userPassed: true as const } : {}),
    ...(c.passed ? { cpuPassed: true as const } : {}),
  };
  const seat = (roster: Roster, entry: RosterEntry): Roster => {
    const next = [...roster];
    const slot =
      next[pair.slot] === null ? pair.slot : bestSlotForPosition(entry.player.positions, next, rulesOf(state));
    if (slot >= 0) next[slot] = entry;
    return next;
  };
  const won: RosterEntry = { player: pair.better, paid: price, ...bids };
  const given: RosterEntry = { player: pair.worse, paid: 0, ...bids, auto: true };
  const reveal: RevealInfo = {
    player: state.currentPlayer,
    userBid: u.bid,
    cpuBid: c.bid,
    userPassed: u.passed,
    cpuPassed: c.passed,
    winner,
    amountPaid: price,
    tie: false,
    coinFlip,
    given: { better: pair.better, worse: pair.worse },
    ...(moneyTie ? { moneyTie: true } : {}),
  };
  return {
    ...state,
    userRoster: seat(state.userRoster, winner === "user" ? won : given),
    cpuRoster: seat(state.cpuRoster, winner === "cpu" ? won : given),
    ...(winner === "user" ? { userBudget: state.userBudget - price } : { cpuBudget: state.cpuBudget - price }),
    phase: "revealing",
    reveal,
    pendingEntry: null,
    placementOptions: null,
    pendingSide: null,
    history: [...state.history, { ...reveal, round: state.history.length + 1, autoAwarded: false }],
  };
}

/** Pick Auction: the side that won the pick takes `player` at the price it bid, and the next pick goes up. */
function pickAuctionPick(state: DraftState, side: Side, player: Player): DraftState {
  const won = state.pick?.won;
  if (!won || won.side !== side) return state;
  const roster = [...(side === "user" ? state.userRoster : state.cpuRoster)];
  const slot = bestSlotForPosition(player.positions, roster, rulesOf(state));
  if (slot < 0) return state;
  roster[slot] = {
    player,
    paid: won.price,
    userBid: won.userBid,
    cpuBid: won.cpuBid,
    ...(won.userPassed ? { userPassed: true as const } : {}),
    ...(won.cpuPassed ? { cpuPassed: true as const } : {}),
  };
  const reveal: RevealInfo = {
    player,
    userBid: won.userBid,
    cpuBid: won.cpuBid,
    userPassed: won.userPassed,
    cpuPassed: won.cpuPassed,
    winner: side,
    amountPaid: won.price,
    tie: false,
    coinFlip: false,
    ...(won.tie ? { pickTie: true } : {}),
  };
  return drawNextPlayer({
    ...state,
    queue: state.queue.filter((p) => p.id !== player.id),
    ...(side === "user" ? { userRoster: roster } : { cpuRoster: roster }),
    currentPlayer: player,
    reveal,
    history: [...state.history, { ...reveal, round: state.history.length + 1, autoAwarded: false }],
    pick: { ...state.pick!, won: null },
  });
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

  if (userPassed && cpuPassed && brokeSide(state)) {
    // The side with money passed on him, so he's the broke side's (it can't refuse).
    winner = brokeSide(state)!;
  } else if (userPassed && cpuPassed) {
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
  } else if (userBid === 0 && cpuBid === 0 && brokeSide(state)) {
    // One side is out of money: it has no say. The side with money decides,
    // so its $0 bid takes him (a pass would have left him to the broke side).
    winner = brokeSide(state) === "user" ? "cpu" : "user";
    amountPaid = 0;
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
  const history = [
    ...state.history,
    { ...reveal, round: state.history.length + 1, autoAwarded: false, ...saleContext(state, reveal.player.id) },
  ];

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

  if ((userOpen === 0 || cpuOpen === 0) && !state.snake) {
    // One roster just filled up. The pool always has exactly enough players
    // for both 5-man rosters, so whatever's left in the queue is exactly
    // enough to fill the other side's remaining slots — hand them over for
    // free instead of running pointless uncontested bidding rounds. They go
    // one at a time (see awardFreePlayer) so the receiving side's roster is
    // visibly assembled rather than jumping straight to the results screen.
    return awardFreePlayer({ ...state, queue }, userOpen === 0 ? "cpu" : "user");
  }

  if (state.pick) {
    // Pick Auction: bidding for the next pick, with nobody up.
    return {
      ...state,
      queue,
      currentPlayer: null,
      phase: "bidding",
      reveal: null,
      pendingEntry: null,
      placementOptions: null,
      autoAward: null,
      nomination: state.nomination ? { ...state.nomination, by: null } : state.nomination,
    };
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
      nomination: {
        ...state.nomination,
        next: state.snake ? snakeTurn(state) : nominatorAfter(state, state.nomination.next),
        by: null,
        hold,
      },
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

/**
 * The side that's out of money while the other still has some, if one is.
 * A broke side has no say in any mode: it can't bid (it bids $0 for it), it
 * never nominates, and the side with money takes whoever it wants, the rest
 * filling the broke side's open spots.
 */
export function brokeSide(state: Pick<DraftState, "userBudget" | "cpuBudget">): Side | null {
  const userBroke = state.userBudget <= 0;
  const cpuBroke = state.cpuBudget <= 0;
  if (userBroke === cpuBroke) return null;
  return userBroke ? "user" : "cpu";
}

/** Who nominates next: `next` by turn, unless that side is out of money and the other isn't. */
function nominatorAfter(state: DraftState, next: Side): Side {
  return brokeSide(state) === next ? (next === "user" ? "cpu" : "user") : next;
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
  // You Cut, I Choose: the cutter picks from those not in Team A yet; the chooser may name anyone.
  if (state.cut) {
    const inA = new Set(state.cut.teamA);
    return state.cut.teamA.length < CUT_SIZE ? state.queue.filter((p) => !inA.has(p.id)) : state.queue;
  }
  const fresh = state.queue.filter((p) => !state.nomination!.hold.includes(p.id));
  return fresh.length > 0 ? fresh : state.queue;
}

/** Snake Draft: whose pick is next (the order's next turn; once a side is full, the other's). */
function snakeTurn(state: DraftState): Side {
  const made = state.history.filter((h) => !h.autoAwarded).length;
  const next = state.snake?.order[made];
  if (next && openSlots(next === "user" ? state.userRoster : state.cpuRoster) > 0) return next;
  return openSlots(state.userRoster) > 0 ? "user" : "cpu";
}

/** You Cut, I Choose: players in each team (src/domain/modes/cutAndChoose: CUT_TEAM_SIZE). */
const CUT_SIZE = 5;

/**
 * You Cut, I Choose: the cutter puts `player` in Team A (five, and it's the
 * chooser's turn); the chooser naming `player` takes his team, the cutter gets
 * the other, and the draft's done.
 */
function cutMove(state: DraftState, side: Side, player: Player): DraftState {
  const cut = state.cut!;
  const chooser: Side = cut.cutter === "user" ? "cpu" : "user";
  if (cut.teamA.length < CUT_SIZE) {
    if (side !== cut.cutter) return state;
    const teamA = [...cut.teamA, player.id];
    return {
      ...state,
      cut: { ...cut, teamA },
      nomination: { ...state.nomination!, next: teamA.length < CUT_SIZE ? cut.cutter : chooser, by: side },
    };
  }
  if (side !== chooser) return state;
  const inA = new Set(cut.teamA);
  const tookA = inA.has(player.id);
  const team = (a: boolean) => state.queue.filter((p) => inA.has(p.id) === a);
  const rules = rulesOf(state);
  const roster = (players: Player[]): Roster => {
    const r: Roster = Array(rules.rosterSize).fill(null);
    players.forEach((p, i) => (r[i] = { player: p, paid: 0, userBid: 0, cpuBid: 0, picked: true }));
    return r;
  };
  const mine = team(tookA);
  const theirs = team(!tookA);
  return finishDraft({
    ...state,
    userRoster: roster(chooser === "user" ? mine : theirs),
    cpuRoster: roster(chooser === "cpu" ? mine : theirs),
    cut: { ...cut, board: state.queue },
  });
}

/**
 * Franchise Tag: reprices the sale just made when its player was tagged
 * (src/domain/modes/franchiseTag tagPrice): the winner's money, his roster
 * entry, the reveal and the history all show what was really paid.
 */
function priceTaggedSale(before: DraftState, sold: DraftState): DraftState {
  const r = sold.reveal!;
  const winner = r.winner!;
  const tags = before.tags!;
  const by = (["user", "cpu"] as Side[]).filter((s) => tags[s] === r.player.id);
  if (by.length === 0) return sold;
  const bid = r.amountPaid;
  const moneyBefore = winner === "user" ? before.userBudget : before.cpuBudget;
  const price = tagPrice(bid, winner, r.player.id, tags, moneyBefore);
  const tagged = { by, bid, price };
  const delta = bid - price;
  const reprice = (roster: Roster) => roster.map((e) => (e && e.player.id === r.player.id ? { ...e, paid: price } : e));
  return {
    ...sold,
    ...(winner === "user"
      ? { userBudget: sold.userBudget + delta, userRoster: reprice(sold.userRoster) }
      : { cpuBudget: sold.cpuBudget + delta, cpuRoster: reprice(sold.cpuRoster) }),
    pendingEntry:
      sold.pendingEntry && sold.pendingEntry.player.id === r.player.id
        ? { ...sold.pendingEntry, paid: price }
        : sold.pendingEntry,
    reveal: { ...r, amountPaid: price, tagged },
    history: sold.history.map((h, i) => (i === sold.history.length - 1 ? { ...h, amountPaid: price, tagged } : h)),
  };
}

/**
 * Franchise Tag: `side` tags `player` (a nomination before the bidding).
 * Once both have tagged, the first player comes up for bids.
 */
function tagMove(state: DraftState, side: Side, player: Player): DraftState {
  const tags = { ...state.tags!, [side]: player.id };
  const other: Side = side === "user" ? "cpu" : "user";
  if (tags[other] === null) {
    return { ...state, tags, nomination: { ...state.nomination!, next: other, by: side } };
  }
  const [first, ...rest] = state.queue;
  return { ...state, tags, nomination: undefined, phase: "bidding", currentPlayer: first, queue: rest };
}

/** Snake Draft: `side` takes `player` for nothing, and the next pick is called for. */
function snakePick(state: DraftState, side: Side, player: Player): DraftState {
  const roster = [...(side === "user" ? state.userRoster : state.cpuRoster)];
  const slot = bestSlotForPosition(player.positions, roster, rulesOf(state));
  if (slot < 0) return state;
  const other = (s: Side) =>
    s === side ? {} : s === "user" ? { userPassed: true as const } : { cpuPassed: true as const };
  roster[slot] = { player, paid: 0, userBid: 0, cpuBid: 0, picked: true, ...other("user"), ...other("cpu") };
  const reveal: RevealInfo = {
    player,
    userBid: 0,
    cpuBid: 0,
    userPassed: side !== "user",
    cpuPassed: side !== "cpu",
    winner: side,
    amountPaid: 0,
    tie: false,
    coinFlip: false,
  };
  return drawNextPlayer({
    ...state,
    queue: state.queue.filter((p) => p.id !== player.id),
    ...(side === "user" ? { userRoster: roster } : { cpuRoster: roster }),
    currentPlayer: player,
    reveal,
    history: [...state.history, { ...reveal, round: state.history.length + 1, autoAwarded: false }],
  });
}

/**
 * `side` puts a player up for bid; the other side nominates next time.
 * Snake Draft: the pick is made there and then (he's `side`'s for nothing).
 */
export function nominate(state: DraftState, side: Side, playerId: number): DraftState {
  if (state.phase !== "nominating" || !state.nomination || state.nomination.next !== side) return state;
  const player = nominatable(state).find((p) => p.id === playerId);
  if (!player) return state;
  if (state.snake) return snakePick(state, side, player);
  if (state.pick) return pickAuctionPick(state, side, player);
  if (state.tags && (state.tags.user === null || state.tags.cpu === null)) return tagMove(state, side, player);
  if (state.cut) return cutMove(state, side, player);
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

/** Who the CPU side nominates (src/domain/cpu/cpuBrain). */
export function cpuNominationFor(
  state: DraftState,
  difficulty: CpuDifficulty | undefined = state.difficulty,
): Player | null {
  if (state.cut) return brainCutMove(state, difficulty);
  if (state.pick) return brainPickAuctionPick(state, difficulty);
  if (state.tags && (state.tags.user === null || state.tags.cpu === null)) return brainTag(state, difficulty);
  return state.snake ? brainSnakePick(state, difficulty) : brainNomination(state, difficulty);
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
  // Steal: the side that lost him may take him. A CPU side decides now; a person gets the choice.
  const offer = stealOfferAfter(state);
  if (offer) {
    const thief = otherSide(offer.from);
    if (!state.humans.includes(thief)) return resolveSteal(state, offer, cpuWantsSteal(state, offer));
    return { ...state, phase: "stealing", pendingSide: thief, steal: { ...state.steal!, offer } };
  }
  // Mulligan: the side that lost him may redo the sale. A CPU side decides now; a person gets the choice.
  const redo = mulliganOfferAfter(state);
  if (redo) {
    const caller = otherSide(redo.from);
    if (!state.humans.includes(caller)) return resolveMulligan(state, redo, cpuWantsMulligan(state, redo));
    return { ...state, phase: "stealing", pendingSide: caller, mulligan: { ...state.mulligan!, offer: redo } };
  }
  return drawNextPlayer(state);
}

/**
 * Mulligan: the mulligan on offer for the player just won, or null (src/domain/modes/mulligan).
 * The losing side must have bid on him, have a mulligan and money left, and he mustn't have been redone already.
 */
export function mulliganOfferAfter(state: DraftState): MulliganOffer | null {
  const r = state.reveal;
  const m = state.mulligan;
  if (!m || state.phase !== "revealing" || !r || r.winner === null || r.tie || r.coinFlip) return null;
  const caller = otherSide(r.winner);
  const passed = caller === "user" ? r.userPassed : r.cpuPassed;
  const money = caller === "user" ? state.userBudget : state.cpuBudget;
  if (passed || m.left[caller] <= 0 || money <= 0 || m.used.includes(r.player.id)) return null;
  return {
    player: r.player,
    from: r.winner,
    paid: r.amountPaid,
    first: { user: r.userPassed ? null : r.userBid, cpu: r.cpuPassed ? null : r.cpuBid },
  };
}

/**
 * Whether a CPU side calls its mulligan: on a player it bid on and still
 * wants, who went cheaply enough that it would now outbid that price.
 */
export function cpuWantsMulligan(state: DraftState, offer: MulliganOffer): boolean {
  const caller = otherSide(offer.from);
  const view = { ...state, currentPlayer: offer.player, phase: "bidding" as const, mulligan: undefined };
  const seen = caller === "cpu" ? view : flipPerspective(view);
  const a = brainBid(seen, state.difficulty);
  const money = caller === "user" ? state.userBudget : state.cpuBudget;
  return !a.passed && a.amount > offer.paid && money > offer.paid;
}

function resolveMulligan(state: DraftState, offer: MulliganOffer, take: boolean): DraftState {
  const caller = otherSide(offer.from);
  const mulligan = { ...state.mulligan!, offer: null };
  const base: DraftState = { ...state, phase: "revealing", pendingSide: null, mulligan };
  if (!take) return drawNextPlayer(base);
  // The sale's off: the winner gets him off their roster and their money back.
  const fromRoster = offer.from === "user" ? state.userRoster : state.cpuRoster;
  const was = fromRoster.find((e) => e?.player.id === offer.player.id) ?? null;
  const refund = was?.paid ?? 0;
  const left = reoptimizeRoster(
    fromRoster.map((e) => (e?.player.id === offer.player.id ? null : e)),
    rulesOf(state),
  );
  const history = state.history.map((h, i) =>
    i === state.history.length - 1 && h.player.id === offer.player.id ? { ...h, mulliganed: { by: caller } } : h,
  );
  // And he goes straight back up, for both sides to bid on again.
  return {
    ...base,
    ...(offer.from === "user"
      ? { userRoster: left, userBudget: state.userBudget + refund }
      : { cpuRoster: left, cpuBudget: state.cpuBudget + refund }),
    history,
    currentPlayer: offer.player,
    phase: "bidding",
    reveal: null,
    pendingEntry: null,
    placementOptions: null,
    mulligan: {
      left: { ...mulligan.left, [caller]: mulligan.left[caller] - 1 },
      offer: null,
      used: [...mulligan.used, offer.player.id],
      last: { player: offer.player, by: caller, first: offer.first },
    },
  };
}

const otherSide = (side: Side): Side => (side === "user" ? "cpu" : "user");

/** Steal: the steal on offer for the player just won, or null (src/domain/modes/steal). */
export function stealOfferAfter(state: DraftState): StealOffer | null {
  const r = state.reveal;
  if (!state.steal || state.phase !== "revealing" || !r || r.winner === null || r.tie || r.coinFlip) return null;
  const thief = otherSide(r.winner);
  if (state.steal.left[thief] <= 0) return null;
  if (openSlots(thief === "user" ? state.userRoster : state.cpuRoster) === 0) return null;
  return { player: r.player, from: r.winner, paid: r.amountPaid, price: 0 };
}

/**
 * Whether a CPU side takes the steal on offer: what he's worth to it (its bid
 * on him now) plus the money the other side loses comes to STEAL_CPU_VALUE.
 */
export function cpuWantsSteal(state: DraftState, offer: StealOffer): boolean {
  const thief = otherSide(offer.from);
  const view = { ...state, currentPlayer: offer.player, phase: "bidding" as const, steal: undefined };
  const seen = thief === "cpu" ? view : flipPerspective(view);
  const a = brainBid(seen, state.difficulty);
  return (a.passed ? 0 : a.amount) + (offer.paid ?? 0) >= STEAL_CPU_VALUE;
}

/**
 * The side on offer takes the player (or lets him go), and the draft moves on.
 * Mulligan: `take` calls the mulligan on offer instead (he goes straight back up).
 */
export function decideSteal(state: DraftState, side: Side, take: boolean): DraftState {
  if (state.phase !== "stealing" || state.pendingSide !== side) return state;
  if (state.mulligan?.offer) return resolveMulligan(state, state.mulligan.offer, take);
  const offer = state.steal?.offer;
  if (!offer) return state;
  return resolveSteal(state, offer, take);
}

function resolveSteal(state: DraftState, offer: StealOffer, take: boolean): DraftState {
  const thief = otherSide(offer.from);
  const steal = { ...state.steal!, offer: null };
  const base: DraftState = { ...state, phase: "revealing", pendingSide: null, steal };
  if (!take) return drawNextPlayer(base);
  const rules = rulesOf(state);
  const fromRoster = offer.from === "user" ? state.userRoster : state.cpuRoster;
  const was = fromRoster.find((e) => e?.player.id === offer.player.id) ?? null;
  // The thief pays nothing and the winner's money is gone. (An offer from before free steals carries
  // its price: the thief pays it and the winner gets his money back, as it was then.)
  const refund = offer.price > 0 ? (was?.paid ?? 0) : 0;
  const left = reoptimizeRoster(
    fromRoster.map((e) => (e?.player.id === offer.player.id ? null : e)),
    rules,
  );
  const thiefRoster = [...(thief === "user" ? state.userRoster : state.cpuRoster)];
  thiefRoster[bestSlotForPosition(offer.player.positions, thiefRoster, rules)] = {
    player: offer.player,
    paid: offer.price,
    userBid: was?.userBid ?? 0,
    cpuBid: was?.cpuBid ?? 0,
  };
  const history = state.history.map((h, i) =>
    i === state.history.length - 1 && h.player.id === offer.player.id
      ? { ...h, stolen: { by: thief, price: offer.price } }
      : h,
  );
  const budgets =
    thief === "user"
      ? { userBudget: state.userBudget - offer.price, cpuBudget: state.cpuBudget + refund }
      : { userBudget: state.userBudget + refund, cpuBudget: state.cpuBudget - offer.price };
  return drawNextPlayer({
    ...base,
    ...budgets,
    userRoster: thief === "user" ? thiefRoster : left,
    cpuRoster: thief === "cpu" ? thiefRoster : left,
    history,
    steal: {
      left: { ...steal.left, [thief]: steal.left[thief] - 1 },
      offer: null,
      last: { ...offer, by: thief },
    },
  });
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
    ...(r.tagged ? { tagged: { ...r.tagged, by: r.tagged.by.map((b) => side(b) as Side) } } : {}),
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
    history: state.history.map((h) => {
      const r = reveal(h);
      const stolen = h.stolen ? { stolen: { ...h.stolen, by: side(h.stolen.by) as Side } } : {};
      const mulliganed = h.mulliganed ? { mulliganed: { by: side(h.mulliganed.by) as Side } } : {};
      return { ...r, ...stolen, ...mulliganed };
    }),
    humans: state.humans.map((h) => side(h) as Side),
    ...(state.war
      ? {
          war: {
            ...state.war,
            leader: side(state.war.leader),
            turn: side(state.war.turn) as Side,
            out: { user: state.war.out.cpu, cpu: state.war.out.user },
          },
        }
      : {}),
    ...(state.steal
      ? {
          steal: {
            left: { user: state.steal.left.cpu, cpu: state.steal.left.user },
            offer: state.steal.offer ? { ...state.steal.offer, from: side(state.steal.offer.from) as Side } : null,
            last: state.steal.last
              ? {
                  ...state.steal.last,
                  from: side(state.steal.last.from) as Side,
                  by: side(state.steal.last.by) as Side,
                }
              : null,
          },
        }
      : {}),
    ...(state.mulligan
      ? {
          mulligan: {
            left: { user: state.mulligan.left.cpu, cpu: state.mulligan.left.user },
            offer: state.mulligan.offer
              ? {
                  ...state.mulligan.offer,
                  from: side(state.mulligan.offer.from) as Side,
                  first: { user: state.mulligan.offer.first.cpu, cpu: state.mulligan.offer.first.user },
                }
              : null,
            used: state.mulligan.used,
            last: state.mulligan.last
              ? {
                  ...state.mulligan.last,
                  by: side(state.mulligan.last.by) as Side,
                  first: { user: state.mulligan.last.first.cpu, cpu: state.mulligan.last.first.user },
                }
              : null,
          },
        }
      : {}),
    ...(state.downhill ? { downhill: { user: state.downhill.cpu, cpu: state.downhill.user } } : {}),
    ...(state.mysteryHints ? { mysteryHints: { user: state.mysteryHints.cpu, cpu: state.mysteryHints.user } } : {}),
    ...(state.nomination
      ? {
          nomination: { ...state.nomination, next: side(state.nomination.next) as Side, by: side(state.nomination.by) },
        }
      : {}),
    ...(state.snake ? { snake: { order: state.snake.order.map((s) => side(s) as Side) } } : {}),
    ...(state.cut ? { cut: { ...state.cut, cutter: side(state.cut.cutter) as Side } } : {}),
    ...(state.tags ? { tags: { user: state.tags.cpu, cpu: state.tags.user } } : {}),
    ...(state.pick
      ? {
          pick: {
            edge: side(state.pick.edge) as Side,
            won: state.pick.won
              ? {
                  ...state.pick.won,
                  side: side(state.pick.won.side) as Side,
                  userBid: state.pick.won.cpuBid,
                  cpuBid: state.pick.won.userBid,
                  userPassed: state.pick.won.cpuPassed,
                  cpuPassed: state.pick.won.userPassed,
                }
              : null,
          },
        }
      : {}),
  };
}
