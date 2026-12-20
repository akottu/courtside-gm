/**
 * The CPU's brain for every 1v1 draft mode.
 *
 * One way of thinking, run on each mode's own rules:
 *
 *  1. It sees the players through its own eyes. Every CPU misjudges each
 *     player's rating by a fixed amount for the whole draft (how far off is
 *     its "eye": none for a Legend, several points for a Rookie).
 *  2. A quick bid: what share of its money this player is worth, from how
 *     far he stands above the players who'd be left over, weighted by how
 *     much his roster spot counts in this mode (a Full GM star counts double).
 *  3. The stronger CPUs then look ahead. They imagine a spread of bids the
 *     opponent might make, try each bid that would beat one of them (or $0,
 *     or passing), play the rest of the draft out quickly for each, and keep
 *     the bid whose drafts they win most often under this mode's real
 *     scoring: Full GM's stars and facilities, Blacktop's threes, Package
 *     Deal's best five of six, Downhill's falling ceilings, Second Price's
 *     payments, Sunk Cost's lost bids.
 *  4. The weaker ones also bid sloppily: their bids wander off what they meant.
 *
 * Each level is its own player. How well it plays is its place on one ladder
 * for every mode (CPU_LADDER, skillAt): its eye, how sloppy its bids are, how
 * far it looks ahead. How it likes to draft is its style (src/domain/cpu/
 * cpuStyles: a Rookie chases names, a Pro saves, ...), and what it's trying
 * to do in each mode is its strategy there (Strategy, src/domain/cpu/
 * cpuStrategies), learned inside its style by playing the other levels
 * (scripts/cpu/learn-strategies.ts). Its rating is what it then earns
 * against them (scripts/cpu/cpu-elo.ts, Legend at 2100).
 *
 * The top three levels also read their opponent as the draft goes
 * (readOpponent): how much more or less than them it has been paying, and
 * whether more for stars or for depth. They then imagine its bids, in their
 * look-ahead, the way it has actually been bidding.
 *
 * Everything the brain imagines runs on its own random numbers
 * (withSeed in src/domain/rng), so thinking never changes the real draft's draws, and
 * the same position always gets the same decision.
 */
import { CUT_TEAM_SIZE, cutTeamScore } from "@/domain/modes/cutAndChoose";
import { LUX_REACH_LOOSEST, LUX_REACH_SHARPEST, luxuryTaxes } from "@/domain/modes/luxuryTax";
import { blacktopSpread, blacktopTeamStrength } from "@/domain/modes/blacktop";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { CPU_LADDER, eyeAt, normalizeDifficulty, type CpuDifficulty, type CpuTier } from "./cpu";
import { CPU_SKILL } from "./cpuTuning";
import { CPU_STRATEGY } from "./cpuStrategies";
import { CPU_STYLES, draftInStyle } from "./cpuStyles";
import {
  downhillCap,
  nominatable,
  nominate,
  openSlotIndexes,
  resolveRound,
  rulesOf,
  settle,
  type BidAction,
  type DraftState,
} from "@/domain/draft/draft";
import { facilityFor, gmSpread, gmTeamStrength } from "@/domain/modes/fullGm";
import { ONE_MAN_REST_WEIGHT, ONE_MAN_STAR_WEIGHT, oneManAdjust } from "@/domain/modes/oneManShow";
import { luckWinProbability, standardSpread } from "@/domain/simulation/luck";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { lockerRoomAdjust } from "@/domain/modes/lockerRoom";
import { withSeed } from "@/domain/rng";
import { chooseHints, isMysteryDraft, mysteryView } from "./mysteryBrain";
import type { HintType } from "@/domain/modes/mystery";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Player, Roster, RosterEntry, Side } from "@/domain/types";

// ── Modes ──────────────────────────────────────────────────────────

export const BRAIN_MODES = [
  "standard",
  "blacktop",
  "full-gm",
  "deficit",
  "nomination",
  "sunk-cost",
  "xfactor",
  "second-price",
  "open-book",
  "luxury-tax",
  "steal",
  "bidding-war",
  "sealed-list",
  "package-deal",
  "falling-price",
  "downhill",
  "mystery",
  "one-man-show",
  "snake-draft",
  "mulligan",
  "cut-and-choose",
  "stock-market",
  "franchise-tag",
  "pick-auction",
  "give-and-take",
  "locker-room",
] as const;
export type BrainMode = (typeof BRAIN_MODES)[number];

/** Which mode's CPUs play this draft (Mystery's on only what they know: src/domain/cpu/mysteryBrain). */
export function cpuModeOf(state: DraftState): BrainMode {
  if (state.mode && (BRAIN_MODES as readonly string[]).includes(state.mode)) return state.mode as BrainMode;
  if (state.packages) return "package-deal";
  if (state.giveTake) return "give-and-take";
  if (state.lockerRoom) return "locker-room";
  const rules = rulesOf(state).id;
  if (rules === "blacktop") return "blacktop";
  if (rules === "full-gm") return "full-gm";
  if (state.allPay) return "sunk-cost";
  if (state.secondPrice) return "second-price";
  if (state.luxuryTax) return "luxury-tax";
  if (state.steal) return "steal";
  if (state.downhill) return "downhill";
  if (state.oneManShow) return "one-man-show";
  if (state.snake) return "snake-draft";
  if (state.mulligan) return "mulligan";
  if (state.cut) return "cut-and-choose";
  if (state.market) return "stock-market";
  if (state.tags) return "franchise-tag";
  if (state.pick) return "pick-auction";
  if (state.nomination) return "nomination";
  if (state.xfactor) return "xfactor";
  return "standard";
}

// ── Skill ──────────────────────────────────────────────────────────

export interface Skill {
  /** How far off (rating points, one standard deviation) it judges each player. */
  eye: number;
  /** How far its bids wander from what it meant (log scale). */
  waste: number;
  /** Opponent bids it imagines when looking ahead (0: no look-ahead, the quick bid). */
  samples: number;
  /** Impatience: how much more than it should it spends on the first players up (a beginner's habit). */
  rush: number;
  /** How widely it expects the opponent's bid to vary around its own quick estimate (log scale). */
  guess?: number;
  /** Luxury Tax: dollars past the soft cap it will reach for a player worth it. */
  reach?: number;
}

/** A tier's sharpness, 0 (hopeless) to 1 (as sharp as the brain gets), as a set of habits. */
export function skillAt(sharpness: number): Skill {
  const x = Math.max(0, Math.min(1, sharpness));
  return {
    eye: eyeAt(x),
    waste: 1.1 * (1 - x) ** 1.3,
    samples: x < 0.35 ? 0 : Math.round(4 + (12 * (x - 0.35)) / 0.65),
    rush: x < 0.35 ? (1.6 * (0.35 - x)) / 0.35 : 0,
    reach: Math.round(LUX_REACH_SHARPEST + (LUX_REACH_LOOSEST - LUX_REACH_SHARPEST) * (1 - x)),
  };
}

/** Luxury Tax: how far past the soft cap a level reaches: its learned strategy's, else from its sharpness. */
export function luxuryReachOf(difficulty: CpuDifficulty): number {
  const tier = normalizeDifficulty(difficulty) as CpuTier;
  return strategyFor("luxury-tax", tier).reach ?? skillFor("luxury-tax", tier).reach ?? LUX_REACH_LOOSEST;
}

// ── Strategy ───────────────────────────────────────────────────────

/**
 * What a level has learned works in a mode (scripts/cpu/learn-strategies.ts:
 * each level, playing at its own skill, keeps the changes that win it more
 * games against the other levels). Skill is how well it plays; strategy is
 * what it's trying to do.
 */
export interface Strategy {
  /** Leaning on stars (+) or on depth (−): the best player left is worth e^star more, the last e^−star less. */
  star: number;
  /** Spending early (+) or saving for later (−): bids scale by e^(pace·(2·open/size − 1)). */
  pace: number;
  /** Every bid scaled by this. */
  greed: number;
  /** Passes on a player worse than the ones it expects to end up with anyway. */
  plan: boolean;
  /** How widely it expects the opponent's bid to vary when it looks ahead (log scale). */
  guess: number;
  /** Luxury Tax: dollars past the soft cap it will reach for a player worth it. */
  reach?: number;
  /**
   * Who it pictures across the table before it has read them: how much they
   * lean on stars (people lean hard: src/domain/cpu/people) and how much they
   * pay overall. Unset: an even-handed bidder like itself.
   */
  oppStar?: number;
  oppGreed?: number;
}

export const DEFAULT_STRATEGY: Strategy = { star: 0, pace: 0, greed: 1, plan: true, guess: 0.5 };

let testStrategy: Strategy | null = null;
/** The CPU arena's learner tries out a strategy on every CPU until it's set back to null. */
export function setTestStrategy(strategy: Strategy | null): void {
  testStrategy = strategy;
}

/** A level's learned strategy in a mode (Standard's where the mode has none, else the default), inside its style. */
export function strategyFor(mode: BrainMode, tier: CpuTier): Strategy {
  return (
    testStrategy ?? draftInStyle(tier, CPU_STRATEGY[mode]?.[tier] ?? CPU_STRATEGY.standard?.[tier] ?? DEFAULT_STRATEGY)
  );
}

// ── Reading the opponent ───────────────────────────────────────────

/**
 * What the CPU side has seen of its opponent's bidding this draft, next to
 * what the plain quick bid would have paid at each of those moments: `bias`
 * how much more (+) or less (−) it pays (log scale), `tilt` how much more of
 * that goes on the pool's best players (+) than on its depth (−), `spread`
 * how far its bids wander around that (log scale), and `weight` how much
 * there is to go on (0 with nothing seen, toward 1 after a few bids).
 */
export interface OpponentRead {
  bias: number;
  tilt: number;
  spread: number;
  weight: number;
}

/** Bids seen before a level trusts its read halfway. */
const READ_HALF = 3;

/**
 * The draft as it stood when history entry `t` came up: the players won since
 * back out of the rosters (and their prices back in the budgets), and those
 * players back in the queue.
 */
function standingAt(state: DraftState, t: number): DraftState {
  const later = state.history.slice(t);
  const back = { user: 0, cpu: 0 };
  const gone = { user: new Set<number>(), cpu: new Set<number>() };
  for (const h of later) {
    if (h.winner) {
      back[h.winner] += h.amountPaid;
      gone[h.winner].add(h.player.id);
    }
    if (h.lostBid && h.winner) back[other(h.winner)] += h.lostBid;
  }
  const strip = (roster: Roster, side: Side): Roster =>
    roster.map((e) => (e && gone[side].has(e.player.id) ? null : e));
  const upcoming = [
    ...later.slice(1).map((h) => h.player),
    ...(state.currentPlayer ? [state.currentPlayer] : []),
    ...state.queue,
  ];
  return {
    ...state,
    currentPlayer: later[0].player,
    queue: upcoming.filter((p, i) => upcoming.findIndex((q) => q.id === p.id) === i && p.id !== later[0].player.id),
    userBudget: state.userBudget + back.user,
    cpuBudget: state.cpuBudget + back.cpu,
    userRoster: strip(state.userRoster, "user"),
    cpuRoster: strip(state.cpuRoster, "cpu"),
  };
}

export function readOpponent(state: DraftState): OpponentRead {
  const ranked = [...state.pool].sort((a, b) => b.rating - a.rating).map((p) => p.id);
  const last = Math.max(1, ranked.length - 1);
  const xs: number[] = [];
  const zs: number[] = [];
  state.history.forEach((h, t) => {
    // Only rounds the opponent bid in itself: a player handed over for nothing says nothing about its prices.
    if (h.autoAwarded || h.stolen) return;
    const rank = ranked.indexOf(h.player.id);
    if (rank < 0) return;
    const plain = quickBid(standingAt(state, t), "user", 1, false);
    if (plain.passed) return;
    const theirs = h.userPassed ? 0 : h.userBid;
    xs.push(Math.max(-1.5, Math.min(1.5, Math.log((theirs + 1) / (plain.amount + 1)))));
    zs.push(1 - (2 * rank) / last);
  });
  const n = xs.length;
  if (n === 0) return { bias: 0, tilt: 0, spread: 0, weight: 0 };
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const mz = zs.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let varZ = 0;
  for (let i = 0; i < n; i++) {
    cov += (xs[i] - mx) * (zs[i] - mz);
    varZ += (zs[i] - mz) ** 2;
  }
  const tilt = varZ > 0.05 * n ? Math.max(-1.5, Math.min(1.5, cov / varZ)) : 0;
  let rest = 0;
  for (let i = 0; i < n; i++) rest += (xs[i] - mx - tilt * (zs[i] - mz)) ** 2;
  return { bias: mx - tilt * mz, tilt, spread: Math.sqrt(rest / n), weight: n / (n + READ_HALF) };
}

/**
 * How a level imagines its opponent bids: the plain quick bid, moved by what
 * it has read (paying more or less, more on stars or on depth) as far as its
 * style adapts and its read can be trusted.
 */
export function opponentModel(
  read: OpponentRead,
  adapt: number,
  guess: number,
  prior: Strategy = DEFAULT_STRATEGY,
): Strategy {
  const w = Math.max(0, Math.min(1, read.weight * adapt));
  if (w === 0) return { ...prior, guess };
  return {
    ...DEFAULT_STRATEGY,
    star: (1 - w) * prior.star + w * read.tilt,
    greed: Math.exp((1 - w) * Math.log(prior.greed) + w * read.bias),
    guess: Math.sqrt((1 - w) * guess ** 2 + w * read.spread ** 2),
  };
}

/** The opponent a strategy pictures before reading them (its oppStar and oppGreed). */
export function pictured(strat: Strategy): Strategy {
  return { ...DEFAULT_STRATEGY, star: strat.oppStar ?? 0, greed: strat.oppGreed ?? 1, guess: strat.guess };
}

export function sharpnessOf(mode: BrainMode, tier: CpuTier): number {
  return CPU_SKILL[mode]?.[tier] ?? CPU_LADDER[tier];
}

let testSkill: Skill | null = null;
/** The CPU arena's tuner tries out a skill on every CPU until it's set back to null. */
export function setTestSkill(skill: Skill | null): void {
  testSkill = skill;
}

function skillFor(mode: BrainMode, tier: CpuTier): Skill {
  return testSkill ?? skillAt(sharpnessOf(mode, tier));
}

/** A level's skill in a mode (or the arena's test skill), for brains outside this file (src/domain/cpu/giveTakeBrain). */
export const brainSkill = (mode: BrainMode, tier: CpuTier): Skill => skillFor(mode, tier);

// ── Private randomness (never touches the game's streams) ──────────

export function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
export function uniform(key: string): number {
  return (hash(key) + 0.5) / 4294967296;
}
export function gauss(key: string): number {
  const u1 = uniform(`${key}#a`);
  const u2 = uniform(`${key}#b`);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
export function stream(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** The standard normal value with this cumulative probability (Acklam's approximation). */
export function normalQuantile(p: number): number {
  const a = [
    -39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924,
  ];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [
    -0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878,
  ];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const q = p < 0.5 ? p : 1 - p;
  let x: number;
  if (q < 0.02425) {
    const r = Math.sqrt(-2 * Math.log(q));
    x =
      (((((c[0] * r + c[1]) * r + c[2]) * r + c[3]) * r + c[4]) * r + c[5]) /
      ((((d[0] * r + d[1]) * r + d[2]) * r + d[3]) * r + 1);
  } else {
    const r = q - 0.5;
    const t = r * r;
    x =
      ((((((a[0] * t + a[1]) * t + a[2]) * t + a[3]) * t + a[4]) * t + a[5]) * r) /
      (((((b[0] * t + b[1]) * t + b[2]) * t + b[3]) * t + b[4]) * t + 1);
  }
  // Both branches give the lower-tail value for q, so flip it for the upper half.
  return p < 0.5 ? x : -x;
}

/** A key for this draft that stays the same all draft long. */
function draftKey(state: DraftState): string {
  return `${state.category}:${state.pool.map((p) => p.id).join(".")}`;
}

// ── Seeing the players ─────────────────────────────────────────────

/** The draft as this CPU sees it: every player's rating off by its own fixed misjudgment. */
function perceive(state: DraftState, eye: number, key: string): DraftState {
  if (eye <= 0) return state;
  // Keyed by the player object, not his id: in Mystery the upcoming players are
  // stand-ins that share the real players' ids, and looking them up by id would
  // swap the real (secret) player back in.
  const seen = new Map<Player, Player>();
  const see = (p: Player): Player => {
    let q = seen.get(p);
    if (!q) {
      q = { ...p, rating: p.rating + eye * gauss(`${key}:eye:${p.id}`) };
      seen.set(p, q);
    }
    return q;
  };
  const entry = (e: RosterEntry | null): RosterEntry | null => (e ? { ...e, player: see(e.player) } : null);
  return {
    ...state,
    pool: state.pool.map(see),
    queue: state.queue.map(see),
    currentPlayer: state.currentPlayer ? see(state.currentPlayer) : null,
    userRoster: state.userRoster.map(entry),
    cpuRoster: state.cpuRoster.map(entry),
    pendingEntry: entry(state.pendingEntry),
    ...(state.reservePool ? { reservePool: state.reservePool.map(see) } : {}),
    ...(state.packages
      ? {
          packages: Object.fromEntries(
            Object.entries(state.packages).map(([id, [a, b]]) => [id, [see(a), see(b)] as [Player, Player]]),
          ),
        }
      : {}),
  };
}

// ── Scoring a finished draft ───────────────────────────────────────

/** The chance the "cpu" side wins this finished draft, under the mode's own scoring and luck. */
export function cpuWinChance(state: DraftState): number {
  const rules = rulesOf(state).id;
  if (rules === "blacktop") {
    const gap =
      blacktopTeamStrength(state.cpuRoster, state.category) - blacktopTeamStrength(state.userRoster, state.category);
    return luckWinProbability(gap, blacktopSpread(state.userRoster, state.cpuRoster));
  }
  if (rules === "full-gm") {
    const gap =
      gmTeamStrength(state.cpuRoster, state.category) +
      facilityFor(state.cpuBudget).bonus -
      gmTeamStrength(state.userRoster, state.category) -
      facilityFor(state.userBudget).bonus;
    return luckWinProbability(gap, gmSpread(state.userRoster, state.cpuRoster));
  }
  let user: Roster = state.userRoster;
  let cpu: Roster = state.cpuRoster;
  if (state.packages) {
    user = expandPackageRoster(state, user).roster;
    cpu = expandPackageRoster(state, cpu).roster;
  }
  // Luxury Tax: each side's tax comes off its power. One-Man Show: the star counts double, the rest half.
  const tax = state.luxuryTax ? luxuryTaxes(state) : { user: 0, cpu: 0 };
  if (state.oneManShow) {
    const lean = oneManAdjust({ userRoster: user, cpuRoster: cpu });
    tax.user -= lean.user;
    tax.cpu -= lean.cpu;
  }
  // Locker Room: each side's bonuses, less the other side's anchor.
  if (state.lockerRoom) {
    const adj = lockerRoomAdjust({ userRoster: user, cpuRoster: cpu, category: state.category });
    tax.user -= adj.user;
    tax.cpu -= adj.cpu;
  }
  const gap =
    teamStrength(cpu) +
    chemistryBoost(cpu, state.category) -
    tax.cpu -
    (teamStrength(user) + chemistryBoost(user, state.category) - tax.user);
  return luckWinProbability(gap, standardSpread(user, cpu));
}

// ── The quick bid ──────────────────────────────────────────────────

const other = (side: Side): Side => (side === "user" ? "cpu" : "user");
const budgetOf = (s: DraftState, side: Side) => (side === "user" ? s.userBudget : s.cpuBudget);
const rosterOf = (s: DraftState, side: Side) => (side === "user" ? s.userRoster : s.cpuRoster);
const openOf = (s: DraftState, side: Side) => rosterOf(s, side).filter((e) => !e).length;

/** How much a roster spot of this rank counts in this mode (a Full GM star twice, the 13th man a tenth). */
function rankWeight(s: DraftState, rank: number): number {
  // One-Man Show: whoever ends up the star (one of the two best left) counts double, the rest half.
  if (s.oneManShow) return rank < 2 ? ONE_MAN_STAR_WEIGHT : ONE_MAN_REST_WEIGHT;
  const weights = rulesOf(s).slotWeights;
  if (!weights) return 1;
  const slot = Math.min(weights.length - 1, Math.floor(rank / 2));
  const star = rank < 2 ? 2 : rank < 6 ? 1.5 : 1;
  return (weights[slot] ?? 0.1) * star;
}

/** This player's rating once he's in his best open spot on this side's roster. */
function fitRating(s: DraftState, side: Side, p: Player): number {
  const rules = rulesOf(s);
  if (rules.slotWeights) return p.rating;
  const open = openSlotIndexes(rosterOf(s, side));
  if (open.length === 0) return p.rating;
  let pen = Infinity;
  for (const i of open) pen = Math.min(pen, rules.penalty(p.positions, i));
  return p.rating - pen;
}

/**
 * What `side` would quickly bid on the current player: the share of its money
 * he's worth, from how far he stands above the last player who'd still find a
 * roster spot, weighted by how much his spot counts.
 */
function quickBid(s: DraftState, side: Side, jitter = 1, plan = true, strat: Strategy = DEFAULT_STRATEGY): BidAction {
  const p = s.currentPlayer;
  const budget = budgetOf(s, side);
  if (!p) return { passed: true };
  if (budget <= 0) return { passed: false, amount: 0 };
  const mine = openOf(s, side);
  const theirs = openOf(s, other(side));
  if (mine <= 0) return { passed: true };
  const left = [p, ...s.queue].sort((a, b) => b.rating - a.rating);
  const spots = Math.min(left.length, mine + theirs);
  const marginal = left[spots - 1]?.rating ?? 0;
  let total = 0;
  for (let i = 0; i < spots; i++) total += Math.max(0, left[i].rating - marginal) * rankWeight(s, i) + 0.05;
  const rank = left.indexOf(p);
  // Who it expects to end up with if it lets him go: its share of the rest,
  // from the top down, in proportion to its money (all of the best ones when
  // the other side is broke). Someone worse than all of those isn't worth a
  // spot it could fill with one of them.
  const others = left.filter((q) => q !== p);
  const share =
    theirs <= 0 ? 1 : budget + budgetOf(s, other(side)) > 0 ? budget / (budget + budgetOf(s, other(side))) : 0.5;
  let kept = 0;
  let threshold = -Infinity;
  for (let i = 0; i < others.length; i++) {
    if (Math.round((i + 1) * share) > Math.round(i * share)) kept++;
    if (kept === mine) {
      threshold = others[i].rating;
      break;
    }
  }
  const fit = fitRating(s, side, p);
  if (plan && strat.plan && fit < threshold && others.length >= mine) return { passed: true };
  const starFactor = Math.exp(strat.star * (1 - (2 * Math.min(rank, spots - 1)) / Math.max(1, spots - 1)));
  const surplus = (Math.max(0, fit - marginal) * rankWeight(s, rank) + 0.05) * starFactor;
  // Both sides share the players that matter, so each expects to win about its share of them.
  let amount = (budget * surplus * (spots / Math.max(1, mine))) / total;
  amount *= strat.greed * Math.exp(strat.pace * ((2 * mine) / rosterOf(s, side).length - 1));
  if (s.allPay) amount *= 0.55;
  if (s.secondPrice) amount *= 1.15;
  amount *= jitter;
  let cap = theirs > 0 ? Math.min(budget, budgetOf(s, other(side)) + 1) : budget;
  if (s.downhill) cap = Math.min(cap, downhillCap(s, side));
  if (mine === 1) amount = Math.max(amount, Math.min(cap, budget)); // the last spot: no reason to keep money
  return { passed: false, amount: Math.max(0, Math.min(cap, Math.round(amount))) };
}

/** Who `side` would quickly put up: the player it wants most when it has the money, else the one the other side wants most. */
function quickNomination(s: DraftState, side: Side, rnd: () => number): Player | null {
  const options = nominatable(s);
  if (options.length === 0) return null;
  const rich = budgetOf(s, side) >= budgetOf(s, other(side));
  let best = options[0];
  let bestScore = -Infinity;
  for (const p of options) {
    const score = (rich ? p.rating : p.rating - fitRating(s, side, p) + p.rating * 0.2) + rnd() * 2;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

// ── Looking ahead ──────────────────────────────────────────────────

/** Plays the rest of the draft out with quick bids on both sides and scores it for "cpu". */
function rollout(
  start: DraftState,
  rnd: () => number,
  strat: Strategy = DEFAULT_STRATEGY,
  theirs: Strategy = DEFAULT_STRATEGY,
): number {
  let s = settle(start);
  for (let guard = 0; guard < 200 && s.phase !== "done"; guard++) {
    if (s.phase === "nominating" && s.nomination) {
      const side = s.nomination.next;
      const pick = quickNomination(s, side, rnd);
      if (!pick) break;
      s = nominate(s, side, pick.id);
    } else if (s.phase === "bidding") {
      const j = () => Math.exp(0.3 * normalQuantile(Math.min(0.999, Math.max(0.001, rnd()))));
      s = resolveRound(s, quickBid(s, "user", j(), true, theirs), quickBid(s, "cpu", j(), true, strat));
    } else break;
    s = settle(s);
  }
  return s.phase === "done" ? cpuWinChance(s) : 0.5;
}

/** Bids the opponent might make, spread around its quick bid (stratified, so a few cover the range). */
function opponentBids(s: DraftState, count: number, spread: number, model: Strategy): BidAction[] {
  const base = quickBid(s, "user", 1, true, model);
  const budget = s.userBudget;
  const cap = s.downhill ? Math.min(budget, downhillCap(s, "user")) : budget;
  if (base.passed) return Array.from({ length: count }, () => ({ passed: true }) as BidAction);
  return Array.from({ length: count }, (_, k) => {
    const z = normalQuantile((k + 0.5) / count);
    const amount = Math.max(0, Math.min(cap, Math.round(base.amount * Math.exp(spread * z))));
    return { passed: false, amount } as BidAction;
  });
}

function searchBid(
  s: DraftState,
  samples: number,
  key: string,
  strat: Strategy,
  model: Strategy = pictured(strat),
): BidAction {
  const theirs = opponentBids(s, samples, model.guess, model);
  const budget = s.cpuBudget;
  let cap = openOf(s, "user") > 0 ? Math.min(budget, s.userBudget + 1) : budget;
  if (s.downhill) cap = Math.min(cap, downhillCap(s, "cpu"));
  // Against these bids, only beating one of them (by a dollar), $0 or passing can be best.
  const amounts = new Set<number>([0]);
  for (const t of theirs) if (!t.passed && t.amount + 1 <= cap) amounts.add(t.amount + 1);
  const quick = quickBid(s, "cpu", 1, true, strat);
  if (!quick.passed) amounts.add(Math.min(cap, quick.amount));
  const options: BidAction[] = [
    { passed: true },
    ...Array.from(amounts).map((amount) => ({ passed: false as const, amount })),
  ];

  const memo = new Map<string, number>();
  let best: BidAction = options[1];
  let bestValue = -Infinity;
  const outcome = (next: DraftState, k: number) => {
    const id = `${k}|${next.userBudget}|${next.cpuBudget}|${next.reveal?.winner}|${next.reveal?.tie}|${next.downhill?.cpu}`;
    let v = memo.get(id);
    if (v === undefined) {
      v = rollout(next, stream(hash(`${key}:roll:${k}`)), strat, model);
      memo.set(id, v);
    }
    return v;
  };
  // Falling Price: equal limits mean whoever reacts first, a coin flip, not a re-run.
  const falling = s.mode === "falling-price";
  const pass: BidAction = { passed: true };
  for (const mine of options) {
    let total = 0;
    theirs.forEach((t, k) => {
      if (falling && !t.passed && !mine.passed && t.amount === mine.amount) {
        total += (outcome(resolveRound(s, t, pass), k) + outcome(resolveRound(s, pass, mine), k)) / 2;
      } else total += outcome(resolveRound(s, t, mine), k);
    });
    // A dollar saved breaks a tie.
    const value = total / theirs.length - (mine.passed ? 0 : mine.amount * 1e-6);
    if (value > bestValue) {
      bestValue = value;
      best = mine;
    }
  }
  return best;
}

function searchNomination(s: DraftState, samples: number, key: string): Player | null {
  const options = nominatable(s);
  if (options.length <= 1) return options[0] ?? null;
  let best = options[0];
  let bestValue = -Infinity;
  for (const p of options) {
    const up = nominate(s, "cpu", p.id);
    let total = 0;
    for (let k = 0; k < samples; k++) {
      const rnd = stream(hash(`${key}:nom:${k}`));
      total += rollout(up, rnd);
    }
    if (total > bestValue) {
      bestValue = total;
      best = p;
    }
  }
  return best;
}

// ── Decisions ──────────────────────────────────────────────────────

function tierOf(difficulty: CpuDifficulty | undefined): CpuTier {
  return normalizeDifficulty(difficulty ?? "starter") as CpuTier;
}

let testAdapt: number | null = null;
/** The CPU arena tries a level with its opponent-reading turned up or down until it's set back to null. */
export function setTestAdapt(adapt: number | null): void {
  testAdapt = adapt;
}
const adaptOf = (tier: CpuTier) => testAdapt ?? CPU_STYLES[tier].adapt;

/**
 * Modes where a level's read of its opponent doesn't help (scripts/cpu/
 * adapt-check.ts, run before and after the levels learned their styles):
 * what the plain quick bid would pay there isn't how anyone prices a player
 * (Luxury Tax's tax, Steal's steals, Nomination's choosing, Deficit's
 * lopsided money, Bidding War's open auction, Downhill's falling caps), so
 * reading against it misleads.
 */
const UNREAD_MODES: readonly BrainMode[] = ["luxury-tax", "steal", "nomination", "deficit", "bidding-war", "downhill"];

/** A beginner spends big on whoever comes up first and has little left for the rest. */
function impatient(action: BidAction, s: DraftState, rush: number): BidAction {
  if (action.passed || rush <= 0) return action;
  const size = s.cpuRoster.length;
  const open = openOf(s, "cpu");
  const factor = Math.exp(rush * ((2 * open) / size - 1));
  let cap = s.cpuBudget;
  if (s.downhill) cap = Math.min(cap, downhillCap(s, "cpu"));
  return { passed: false, amount: Math.max(0, Math.min(cap, Math.round((action.amount + 1) * factor - 1))) };
}

/** Bids wander for the sloppier tiers: off by a fixed-for-this-moment amount. */
function sloppy(action: BidAction, s: DraftState, waste: number, key: string): BidAction {
  if (action.passed || waste <= 0) return action;
  const z = gauss(`${key}:waste:${s.currentPlayer?.id}:${s.history.length}`);
  let cap = s.cpuBudget;
  if (s.downhill) cap = Math.min(cap, downhillCap(s, "cpu"));
  const amount = Math.round((action.amount + 0.5) * Math.exp(waste * z) - 0.5);
  return { passed: false, amount: Math.max(0, Math.min(cap, amount)) };
}

/** The CPU side's bid on the current player (a "user" side CPU calls this on a flipped state). */
export function brainBid(state: DraftState, difficulty?: CpuDifficulty): BidAction {
  if (!state.currentPlayer) return { passed: true };
  if (state.cpuBudget <= 0) return { passed: false, amount: 0 };
  const tier = tierOf(difficulty);
  const mode = cpuModeOf(state);
  const skill = skillFor(mode, tier);
  const strat = strategyFor(mode, tier);
  const key = `${tier}:${draftKey(state)}`;
  // Mystery: only what a person would know, plus its own hints.
  const known = isMysteryDraft(state) ? mysteryView(state, key) : state;
  const seen = perceive({ ...known, humans: [] }, skill.eye, key);
  const moment = `${key}:${state.history.length}:${state.currentPlayer.id}`;
  const reads = adaptOf(tier) > 0 && !UNREAD_MODES.includes(mode);
  const model = reads
    ? opponentModel(readOpponent(known), adaptOf(tier), strat.guess, pictured(strat))
    : pictured(strat);
  const action = withSeed(moment, () =>
    skill.samples > 0
      ? searchBid(seen, skill.samples, moment, strat, model)
      : impatient(quickBid(seen, "cpu", 1, true, strat), seen, skill.rush),
  );
  return sloppy(action, state, skill.waste, key);
}

/** Mystery: the hints the CPU side buys on the player up now (paid with src/domain/cpu/mysteryBrain withHints). */
export function brainHints(state: DraftState, difficulty?: CpuDifficulty): HintType[] {
  const tier = tierOf(difficulty ?? state.difficulty);
  const sharp = testSkill ? 1 - (testSkill.eye / 16) ** (1 / 1.4) : sharpnessOf("standard", tier);
  const moment = `${tier}:${draftKey(state)}:${state.history.length}:${state.currentPlayer?.id}`;
  return chooseHints(state, "cpu", sharp, (k) => uniform(`${moment}:hint:${k}`));
}

/** Who the CPU side nominates. */
export function brainNomination(state: DraftState, difficulty?: CpuDifficulty): Player | null {
  const tier = tierOf(difficulty);
  const skill = skillFor(cpuModeOf(state), tier);
  const key = `${tier}:${draftKey(state)}`;
  const seen = perceive({ ...state, humans: [] }, skill.eye, key);
  const moment = `${key}:nom:${state.history.length}`;
  const pick = withSeed(moment, () =>
    skill.samples > 0
      ? searchNomination(seen, Math.max(2, Math.round(skill.samples / 2)), moment)
      : quickNomination(seen, "cpu", stream(hash(moment))),
  );
  // Back to the real player object (the CPU may have been looking at its own idea of him).
  return pick ? (nominatable(state).find((p) => p.id === pick.id) ?? null) : null;
}

// ── Sealed List ────────────────────────────────────────────────────

export interface BrainSealedLine {
  player_id: number;
  passed: boolean;
  amount: number;
}

type Resolve = (s: DraftState, user: BrainSealedLine[], cpu: BrainSealedLine[]) => DraftState;

/** A quick list: each player's quick bid as if he were up first. */
function quickList(
  s: DraftState,
  side: Side,
  jitter: (id: number) => number = () => 1,
  strat: Strategy = DEFAULT_STRATEGY,
): BrainSealedLine[] {
  const pool = s.currentPlayer ? [s.currentPlayer, ...s.queue] : s.queue;
  return pool.map((p) => {
    const a = quickBid({ ...s, currentPlayer: p, queue: pool.filter((q) => q !== p) }, side, jitter(p.id), true, strat);
    return { player_id: p.id, passed: a.passed, amount: a.passed ? 0 : a.amount };
  });
}

/**
 * The CPU side's whole sealed list. Sharper tiers start from the quick list
 * and keep any change to one line that wins more against the lists the
 * opponent might hand in.
 */
export function brainSealedList(
  state: DraftState,
  difficulty: CpuDifficulty | undefined,
  resolve: Resolve,
): BrainSealedLine[] {
  const tier = tierOf(difficulty);
  const skill = skillFor("sealed-list", tier);
  const strat = strategyFor("sealed-list", tier);
  const key = `${tier}:${draftKey(state)}`;
  const seen = perceive({ ...state, humans: [] }, skill.eye, key);
  const list = withSeed(`${key}:sealed`, () => {
    let mine = quickList(seen, "cpu", () => 1, strat);
    if (skill.samples === 0) return mine;
    const theirs = Array.from({ length: skill.samples }, (_, k) =>
      quickList(seen, "user", (id) =>
        Math.exp(0.5 * normalQuantile((((k * 7 + id) % skill.samples) + 0.5) / skill.samples)),
      ),
    );
    const score = (l: BrainSealedLine[]) => {
      let total = 0;
      for (const t of theirs) total += cpuWinChance(settle(resolve(seen, t, l)));
      return total / theirs.length;
    };
    let current = score(mine);
    for (let sweep = 0; sweep < 2; sweep++) {
      for (let i = 0; i < mine.length; i++) {
        const line = mine[i];
        // -1: pass on him (keeping the spot for someone better later on the list).
        const tries = new Set<number>([
          -1,
          0,
          1,
          line.amount - 2,
          line.amount - 1,
          line.amount + 1,
          line.amount + 2,
          Math.round(line.amount * 1.4),
          Math.round(line.amount * 0.7),
        ]);
        for (const amount of Array.from(tries)) {
          if (amount < -1 || amount > seen.cpuBudget) continue;
          if (amount === -1 ? line.passed : !line.passed && amount === line.amount) continue;
          const next = mine.map((l, j) =>
            j === i ? (amount === -1 ? { ...l, passed: true, amount: 0 } : { ...l, passed: false, amount }) : l,
          );
          const v = score(next);
          if (v > current + 1e-9) {
            current = v;
            mine = next;
          }
        }
      }
    }
    return mine;
  });
  // The sloppier tiers' lists wander, and a beginner front-loads: big bids on
  // whoever comes up first, little left for the rest.
  const n = Math.max(1, list.length - 1);
  return list.map((l, i) => {
    if (l.passed || (skill.waste <= 0 && skill.rush <= 0)) return l;
    const z = gauss(`${key}:sealed-waste:${l.player_id}`);
    const lean = Math.exp(skill.rush * (1 - (2 * i) / n));
    const amount = Math.round((l.amount + 0.5) * lean * Math.exp(skill.waste * z) - 0.5);
    return { ...l, amount: Math.max(0, Math.min(state.cpuBudget, amount)) };
  });
}

// ── Snake Draft ────────────────────────────────────────────────────

/** Who `side` would take on sight: the best player once he's in his best open spot (no thought for later picks). */
function snakeGreedy(s: DraftState, side: Side): Player | null {
  let best: Player | null = null;
  let bestFit = -Infinity;
  for (const p of nominatable(s)) {
    const fit = fitRating(s, side, p);
    if (fit > bestFit) {
      bestFit = fit;
      best = p;
    }
  }
  return best;
}

/** The rest of a snake draft from here, both sides taking whoever's best for them on sight. */
function snakePlayOut(s: DraftState): DraftState {
  let state: DraftState = { ...s, humans: [] };
  for (let guard = 0; guard < 40 && state.phase === "nominating" && state.nomination; guard++) {
    const side = state.nomination.next;
    const pick = snakeGreedy(state, side);
    if (!pick) break;
    state = nominate(state, side, pick.id);
  }
  return state;
}

/**
 * Snake Draft: the CPU side's pick. Every level sees the board through its own
 * eye. The ones that look ahead try each player, play the rest of the draft
 * out (both sides then taking whoever's best for them), and take the one whose
 * finished draft they're likeliest to win; the others take whoever's best for
 * them on sight.
 */
export function brainSnakePick(state: DraftState, difficulty?: CpuDifficulty): Player | null {
  const tier = tierOf(difficulty ?? state.difficulty);
  const skill = skillFor("snake-draft", tier);
  const key = `${tier}:${draftKey(state)}:snake:${state.history.length}`;
  const seen = perceive({ ...state, humans: [] }, skill.eye, key);
  const options = nominatable(seen);
  if (options.length === 0) return null;
  let pick: Player | null;
  if (skill.samples === 0) pick = snakeGreedy(seen, "cpu");
  else {
    pick = null;
    let bestChance = -Infinity;
    for (const p of options) {
      const after = snakePlayOut(nominate(seen, "cpu", p.id));
      const chance = after.phase === "done" ? cpuWinChance(after) : 0;
      if (chance > bestChance) {
        bestChance = chance;
        pick = p;
      }
    }
  }
  // Hand back the real player (the one seen carries the CPU's misjudged rating).
  return pick ? (nominatable(state).find((p) => p.id === pick!.id) ?? null) : null;
}

// ── You Cut, I Choose ──────────────────────────────────────────────

/** Every way to fill `teamA` up to `size` from `rest` (each split once). */
function splitsFrom(teamA: Player[], rest: Player[], size: number): Player[][] {
  const out: Player[][] = [];
  const need = size - teamA.length;
  const go = (start: number, chosen: Player[]) => {
    if (chosen.length === need) {
      out.push([...teamA, ...chosen]);
      return;
    }
    for (let i = start; i <= rest.length - (need - chosen.length); i++) go(i + 1, [...chosen, rest[i]]);
  };
  go(0, []);
  return out;
}

/**
 * You Cut, I Choose: the CPU side's next move (src/domain/modes/cutAndChoose).
 * Cutting, it looks for the most even split of the board it can still make
 * (the chooser takes the better team) and puts that split's next player in
 * Team A. Choosing, it takes the team it rates higher. Every level sees the
 * board through its own eye, so the lower ones misjudge the split.
 */
export function brainCutMove(state: DraftState, difficulty?: CpuDifficulty): Player | null {
  const cut = state.cut;
  if (!cut || state.phase !== "nominating") return null;
  const tier = tierOf(difficulty ?? state.difficulty);
  const skill = skillFor("cut-and-choose", tier);
  // One look at the board for the whole draft, so the CPU's split holds together move to move.
  const seen = perceive({ ...state, humans: [] }, skill.eye, `${tier}:${draftKey(state)}:cut`);
  const score = (players: Player[]) => cutTeamScore(seen, players);
  const inA = new Set(cut.teamA);
  const teamA = seen.queue.filter((p) => inA.has(p.id));
  const rest = seen.queue.filter((p) => !inA.has(p.id));
  const real = (p: Player | undefined) => (p ? (state.queue.find((q) => q.id === p.id) ?? null) : null);
  // The lower levels go by the names: a snake split of the board by rating, and the team with the higher ratings.
  const naive = skill.samples === 0;
  const sum = (players: Player[]) => players.reduce((t, p) => t + p.rating, 0);
  if (naive && cut.teamA.length < CUT_TEAM_SIZE) {
    const ranked = [...seen.queue].sort((x, y) => y.rating - x.rating);
    const snake = ranked.filter((_, i) => [0, 3, 4, 7, 8].includes(i));
    return real(snake.find((p) => !inA.has(p.id)) ?? rest[0]);
  }
  if (naive) return real(sum(teamA) >= sum(rest) ? teamA[0] : rest[0]);
  if (cut.teamA.length < CUT_TEAM_SIZE) {
    let best: Player[] | null = null;
    let gap = Infinity;
    for (const a of splitsFrom(teamA, rest, CUT_TEAM_SIZE)) {
      const ids = new Set(a.map((p) => p.id));
      const g = Math.abs(score(a) - score(seen.queue.filter((p) => !ids.has(p.id))));
      if (g < gap) {
        gap = g;
        best = a;
      }
    }
    const next = (best ?? []).filter((p) => !inA.has(p.id)).sort((x, y) => y.rating - x.rating)[0];
    return real(next);
  }
  return real(score(teamA) >= score(rest) ? teamA[0] : rest[0]);
}

// ── Franchise Tag ──────────────────────────────────────────────────

/**
 * Franchise Tag: the player the CPU side tags. The best player on the board,
 * as it sees him: he's the one most worth fighting over, so it either gets
 * him at half price or the other GM pays double for him. The lower levels'
 * eye can land the tag on a lesser player.
 */
// ── Pick Auction ───────────────────────────────────────────────────

/** Pick Auction: who the CPU takes with a pick it won (the best fit it sees for its roster). */
export function brainPickAuctionPick(state: DraftState, difficulty?: CpuDifficulty): Player | null {
  const tier = tierOf(difficulty ?? state.difficulty);
  const skill = skillFor("pick-auction", tier);
  const seen = perceive({ ...state, humans: [] }, skill.eye, `${tier}:${draftKey(state)}:pick:${state.history.length}`);
  const best = snakeGreedy(seen, "cpu");
  return best ? (state.queue.find((p) => p.id === best.id) ?? null) : null;
}

/**
 * Pick Auction: what the CPU bids for the next pick: what it would bid on the
 * player it would take with it, as if he alone were up.
 */
export function brainPickBid(state: DraftState, difficulty?: CpuDifficulty): BidAction {
  const target = brainPickAuctionPick(state, difficulty);
  if (!target) return { passed: true };
  const view: DraftState = {
    ...state,
    phase: "bidding",
    currentPlayer: target,
    queue: state.queue.filter((p) => p.id !== target.id),
    pick: undefined,
    nomination: undefined,
    mode: "pick-auction",
  };
  // Against a side with no money, $1 takes every pick ($0 would tie, and ties alternate).
  if (state.userBudget <= 0 && state.cpuBudget > 0) {
    return { passed: false, amount: state.pick?.edge === "cpu" ? 0 : 1 };
  }
  return brainBid(view, difficulty);
}

export function brainTag(state: DraftState, difficulty?: CpuDifficulty): Player | null {
  const tier = tierOf(difficulty ?? state.difficulty);
  const skill = skillFor("franchise-tag", tier);
  const seen = perceive({ ...state, humans: [] }, skill.eye, `${tier}:${draftKey(state)}:tag`);
  const best = [...nominatable(seen)].sort((a, b) => b.rating - a.rating || a.id - b.id)[0];
  return best ? (state.queue.find((p) => p.id === best.id) ?? null) : null;
}
