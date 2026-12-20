/**
 * The CPU arena: two CPU tiers draft against each other in a mode, on the
 * real engine, and we read off how likely each side's team is to win, with
 * the mode's own scoring and luck (src/domain/cpu/cpuBrain cpuWinChance).
 * scripts/cpu/learn-strategies.ts has each level learn its strategy here;
 * scripts/cpu/cpu-elo.ts plays every pair of levels and fits their ratings.
 *
 * Each draft is deterministic for its seed, and the result is the exact
 * series win probability, not one random series, so the numbers settle with
 * far fewer games.
 */
import { CPU_TIER_IDS, type CpuTier } from "./cpu";
import {
  brainHints,
  brainSealedList,
  cpuWinChance,
  setTestAdapt,
  setTestSkill,
  setTestStrategy,
  type BrainMode,
  type Skill,
  type Strategy,
} from "./cpuBrain";
import {
  cpuActionFor,
  cpuNominationFor,
  createModeDraft,
  flipPerspective,
  nominate,
  resolveRound,
  settle,
  startNomination,
  type BidAction,
  type DraftState,
} from "@/domain/draft/draft";
import { peopleBid, recordedBidder, type RecordedDraft } from "./people";
import type { Player } from "@/domain/types";
import { GM_BUDGET, GM_POOL_SIZE } from "@/domain/modes/fullGm";
import { createPackageDraft } from "@/domain/modes/packageDeal";
import { createGiveTakeDraft } from "@/domain/modes/giveAndTake";
import { drawPool, getPool } from "@/domain/players/pools";
import { resolveSealed } from "@/domain/pvp/pvpEngine";
import { random, withSeed } from "@/domain/rng";
import { withXFactor } from "@/domain/modes/xfactor";
import { freshSteals } from "@/domain/modes/steal";
import { warOpener, warOutcome } from "@/domain/modes/biddingWar";
import { withHints } from "./mysteryBrain";
import { snakeBoard, startSnakeDraft } from "@/domain/modes/snakeDraft";
import { freshMulligans } from "@/domain/modes/mulligan";
import { startCutDraft } from "@/domain/modes/cutAndChoose";
import { withMarket } from "@/domain/modes/stockMarket";
import { startTagging } from "@/domain/modes/franchiseTag";
import { startPickAuction } from "@/domain/modes/pickAuction";

export const ARENA_MODES = [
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
] as const satisfies readonly BrainMode[];
export type ArenaMode = (typeof ARENA_MODES)[number];

/** Pools with enough players for every arena mode (Full GM needs 26). */
const ARENA_POOLS = ["modern-day", "all-stars", "hall-of-fame", "espn-100", "fan-favorites", "athletic-freaks"];

/**
 * A player in the arena: a named tier (its sharpness comes from
 * src/domain/cpu/cpuTuning), or a test skill the tuner is trying out.
 */
export type Contender =
  | CpuTier
  | { skill: Skill; name: string; strategy?: Strategy; adapt?: number }
  /** A scripted bidder (src/domain/cpu/people: how people bid); anything else it does, it does as a Starter. */
  | { name: string; bidder: (view: DraftState) => BidAction };

/** People, as they bid against the CPU (src/domain/cpu/people). */
export const PEOPLE: Contender = { name: "people", bidder: peopleBid };

function play<T>(who: Contender, fn: (tier: CpuTier) => T): T {
  if (typeof who === "string") return fn(who);
  if ("bidder" in who) return fn("starter");
  setTestSkill(who.skill);
  setTestStrategy(who.strategy ?? null);
  // A test player reads its opponent as much as it's told to (not at all unless told).
  setTestAdapt(who.adapt ?? 0);
  try {
    // The tier name only seeds the CPU's private misjudgments.
    return fn("pro");
  } finally {
    setTestSkill(null);
    setTestStrategy(null);
    setTestAdapt(null);
  }
}

/** The move for one side of the draft. */
function actionFor(state: DraftState, side: "user" | "cpu", who: Contender): BidAction {
  const view = side === "cpu" ? state : flipPerspective(state);
  if (typeof who !== "string" && "bidder" in who) return who.bidder(view);
  return play(who, (tier) => cpuActionFor({ ...view, difficulty: tier }, tier));
}

function newDraft(mode: ArenaMode, poolId: string, seed: string): DraftState {
  const base = { category: poolId, difficulty: "starter" as const, mode };
  const shuffled = () =>
    [...getPool(poolId)].sort((a, b) => random(`${seed}:sh:${a.id}`) - random(`${seed}:sh:${b.id}`));
  let s: DraftState;
  switch (mode) {
    case "blacktop":
      s = createModeDraft({ ...base, pool: shuffled().slice(0, 6), rules: "blacktop", userBudget: 15, cpuBudget: 15 });
      break;
    case "full-gm":
      s = createModeDraft({
        ...base,
        pool: shuffled().slice(0, GM_POOL_SIZE),
        rules: "full-gm",
        userBudget: GM_BUDGET,
        cpuBudget: GM_BUDGET,
      });
      break;
    case "deficit": {
      // One side starts $5–15 short; which side alternates with the seed.
      const short = 5 + Math.floor(random(`${seed}:short`) * 11);
      const userShort = random(`${seed}:who`) < 0.5;
      s = createModeDraft({
        ...base,
        pool: drawPool(poolId),
        userBudget: userShort ? 25 - short : 25,
        cpuBudget: userShort ? 25 : 25 - short,
        economyBudget: 25,
      });
      break;
    }
    case "sunk-cost":
      s = {
        ...createModeDraft({ ...base, pool: drawPool(poolId), userBudget: 50, cpuBudget: 50, economyBudget: 50 }),
        allPay: true,
      };
      break;
    case "second-price":
      s = { ...createModeDraft({ ...base, pool: drawPool(poolId) }), secondPrice: true };
      break;
    case "steal":
      s = { ...createModeDraft({ ...base, pool: drawPool(poolId) }), steal: freshSteals() };
      break;
    case "luxury-tax":
      s = {
        ...createModeDraft({ ...base, pool: drawPool(poolId), userBudget: 50, cpuBudget: 50, economyBudget: 25 }),
        luxuryTax: true,
      };
      break;
    case "downhill":
      s = { ...createModeDraft({ ...base, pool: drawPool(poolId) }), downhill: { user: null, cpu: null } };
      break;
    case "one-man-show":
      s = { ...createModeDraft({ ...base, pool: drawPool(poolId) }), oneManShow: true };
      break;
    case "snake-draft":
      s = startSnakeDraft(
        createModeDraft({ ...base, pool: snakeBoard(drawPool(poolId), getPool(poolId)) }),
        random(`${seed}:first`) < 0.5 ? "user" : "cpu",
      );
      break;
    case "cut-and-choose":
      s = startCutDraft(
        createModeDraft({ ...base, pool: drawPool(poolId) }),
        random(`${seed}:first`) < 0.5 ? "user" : "cpu",
      );
      break;
    case "franchise-tag":
      s = startTagging(createModeDraft({ ...base, pool: drawPool(poolId) }));
      break;
    case "pick-auction":
      s = startPickAuction(
        createModeDraft({ ...base, pool: drawPool(poolId) }),
        random(`${seed}:edge`) < 0.5 ? "user" : "cpu",
      );
      break;
    case "stock-market":
      s = withMarket(createModeDraft({ ...base, pool: drawPool(poolId) }));
      break;
    case "mulligan":
      s = { ...createModeDraft({ ...base, pool: drawPool(poolId) }), mulligan: freshMulligans() };
      break;
    case "package-deal":
      s = { ...createPackageDraft(poolId, "starter"), mode };
      break;
    case "give-and-take":
      s = createGiveTakeDraft(poolId, "starter");
      break;
    case "locker-room":
      s = { ...createModeDraft({ ...base, pool: drawPool(poolId) }), lockerRoom: true };
      break;
    case "xfactor":
      s = withXFactor(createModeDraft({ ...base, pool: drawPool(poolId) }));
      break;
    default:
      s = createModeDraft({ ...base, pool: drawPool(poolId) });
  }
  // Nobody here is a person: both sides place their own picks.
  return { ...s, humans: [] };
}

/** Falling Price between two CPUs: whoever's limit the price reaches first grabs him (a tie goes to the faster reaction). */
function fallingRound(s: DraftState, a: Contender, b: Contender, seed: string): DraftState {
  const limit = (side: "user" | "cpu", who: Contender) => {
    const act = actionFor(s, side, who);
    const budget = side === "user" ? s.userBudget : s.cpuBudget;
    return act.passed ? -1 : Math.min(act.amount, budget);
  };
  const ua = limit("user", a);
  const cb = limit("cpu", b);
  const pass = { passed: true as const };
  if (ua < 0 && cb < 0) return resolveRound(s, pass, pass);
  if (ua === cb) {
    const userFirst = random(`${seed}:react:${s.history.length}`) < 0.5;
    return userFirst
      ? resolveRound(s, { passed: false, amount: ua }, pass)
      : resolveRound(s, pass, { passed: false, amount: cb });
  }
  return ua > cb
    ? resolveRound(s, { passed: false, amount: ua }, pass)
    : resolveRound(s, pass, { passed: false, amount: cb });
}

/** Bidding War between two CPUs: each raises $1 in turns up to its own bid on him (src/domain/modes/biddingWar). */
function warRound(s: DraftState, a: Contender, b: Contender): DraftState {
  const limit = (side: "user" | "cpu", who: Contender) => {
    const act = actionFor(s, side, who);
    return act.passed ? 0 : Math.min(act.amount, side === "user" ? s.userBudget : s.cpuBudget);
  };
  const { winner, price } = warOutcome({ user: limit("user", a), cpu: limit("cpu", b) }, warOpener(s));
  const pass = { passed: true as const };
  if (!winner) return resolveRound(s, pass, pass);
  const won = { passed: false as const, amount: price };
  const lost = price > 1 ? { passed: false as const, amount: price - 1 } : pass;
  return winner === "user" ? resolveRound(s, won, lost) : resolveRound(s, lost, won);
}

function sealedList(s: DraftState, side: "user" | "cpu", who: Contender) {
  const view = side === "cpu" ? s : flipPerspective(s);
  return play(who, (tier) => brainSealedList({ ...view, difficulty: tier }, tier, resolveSealed));
}

/**
 * One draft between `a` (the "user" side) and `b` (the "cpu" side).
 * Returns the chance a's team wins.
 */
export function duel(mode: ArenaMode, a: Contender, b: Contender, seed: string): number {
  const s = duelDraft(mode, a, b, seed);
  return s.phase === "done" ? 1 - cpuWinChance(s) : 0.5;
}

/** Mystery: both sides buy the hints they want on the player up (the "user" side on a flipped view). */
function buyHints(s: DraftState, a: Contender, b: Contender): DraftState {
  let next = withHints(
    s,
    "cpu",
    play(b, (tier) => brainHints(s, tier)),
  );
  const flipped = flipPerspective(next);
  next = flipPerspective(
    withHints(
      flipped,
      "cpu",
      play(a, (tier) => brainHints(flipped, tier)),
    ),
  );
  return next;
}

/**
 * A real person's draft replayed against `cpu`: the same players in the same
 * order, the person bidding what they actually bid (src/domain/cpu/people
 * recordedBidder) as the "user" side. Null when a player in it is no longer
 * in its pool.
 */
export function replayDraft(rec: RecordedDraft, cpu: Contender, seed: string): DraftState | null {
  const byId = new Map(getPool(rec.category).map((p) => [p.id, p]));
  const pool = rec.order.map((id) => byId.get(id));
  if (pool.some((p) => !p)) return null;
  const person: Contender = { name: "recorded", bidder: recordedBidder(rec) };
  return withSeed(seed, () => {
    let s: DraftState = {
      ...createModeDraft({ category: rec.category, difficulty: "starter", mode: "standard", pool: pool as Player[] }),
      humans: [],
    };
    for (let guard = 0; guard < 400 && s.phase !== "done"; guard++) {
      if (s.phase === "bidding") s = resolveRound(s, actionFor(s, "user", person), actionFor(s, "cpu", cpu));
      s = settle(s);
      if (s.phase === "placing") break;
    }
    return s;
  });
}

/** The finished draft from one duel (for looking into what happened, and the bots' games). */
export function duelDraft(mode: ArenaMode, a: Contender, b: Contender, seed: string, pool?: string): DraftState {
  return withSeed(seed, () => {
    const poolId = pool ?? ARENA_POOLS[Math.floor(random(`${seed}:pool`) * ARENA_POOLS.length)];
    let s = newDraft(mode, poolId, seed);
    if (mode === "sealed-list") {
      s = settle(resolveSealed(s, sealedList(s, "user", a), sealedList(s, "cpu", b)));
    } else {
      if (mode === "nomination") s = startNomination(s, random(`${seed}:first`) < 0.5 ? "user" : "cpu");
      for (let guard = 0; guard < 400 && s.phase !== "done"; guard++) {
        if (s.phase === "nominating" && s.nomination) {
          const side = s.nomination.next;
          const view = side === "cpu" ? s : flipPerspective(s);
          const pick = play(side === "user" ? a : b, (tier) => cpuNominationFor(view, tier));
          s = pick ? nominate(s, side, pick.id) : settle(s);
        } else if (s.phase === "bidding") {
          // Mystery: each side buys its hints on the player up first, as a person would.
          if (mode === "mystery") s = buyHints(s, a, b);
          s =
            mode === "falling-price"
              ? fallingRound(s, a, b, seed)
              : mode === "bidding-war"
                ? warRound(s, a, b)
                : resolveRound(s, actionFor(s, "user", a), actionFor(s, "cpu", b));
        }
        s = settle(s);
        if (s.phase === "placing") break; // shouldn't happen with no humans
      }
    }
    return s;
  });
}

/** a's average chance against b over `games` drafts, sides swapped every other draft. */
export function matchup(mode: ArenaMode, a: Contender, b: Contender, games: number, seedBase: string): number {
  let total = 0;
  for (let g = 0; g < games; g++) {
    const seed = `${seedBase}:${mode}:${g}`;
    total += g % 2 === 0 ? duel(mode, a, b, seed) : 1 - duel(mode, b, a, seed);
  }
  return total / games;
}

export interface ArenaResult {
  mode: ArenaMode;
  /** p[i][j]: tier i's average chance to beat tier j (sides swapped half the time). */
  p: number[][];
  /** Fitted ratings, mean pinned to the targets' mean. */
  elo: number[];
}

export const ELO_TARGETS: Record<CpuTier, number> = {
  rookie: 300,
  pro: 600,
  starter: 900,
  "all-star": 1200,
  superstar: 1500,
  "hall-of-fame": 1800,
  legend: 2100,
};

/** Every pair of tiers, `games` drafts each (half with each tier on each side). */
export function arena(mode: ArenaMode, games: number, scale: number, seedBase = "arena"): ArenaResult {
  const n = CPU_TIER_IDS.length;
  const p = Array.from({ length: n }, () => new Array(n).fill(0.5));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      p[i][j] = matchup(mode, CPU_TIER_IDS[i], CPU_TIER_IDS[j], games, `${seedBase}:${i}:${j}`);
      p[j][i] = 1 - p[i][j];
    }
  }
  return { mode, p, elo: fitElo(p, scale) };
}

/** The win chance a rating edge means on a scale (src/domain/pvp/rating: 400 is classic Elo). */
export const expected = (edge: number, scale: number) => 1 / (1 + Math.pow(10, -edge / scale));

/**
 * Ratings that best explain the head-to-head matrix (Bradley–Terry by
 * gradient ascent on the log-likelihood). Ratings only measure differences,
 * so the mean is pinned to the targets' mean (1200).
 */
export function fitElo(p: number[][], scale: number): number[] {
  const n = p.length;
  const r = new Array(n).fill(0);
  const clamp = (x: number) => Math.min(1 - 1e-6, Math.max(1e-6, x));
  for (let it = 0; it < 20000; it++) {
    const grad = new Array(n).fill(0);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        grad[i] += clamp(p[i][j]) - expected(r[i] - r[j], scale);
      }
    for (let i = 0; i < n; i++) r[i] += (scale / 10) * grad[i];
  }
  const mean = r.reduce((a, b) => a + b, 0) / n;
  const targetMean = Object.values(ELO_TARGETS).reduce((a, b) => a + b, 0) / n;
  return r.map((x) => Math.round(x - mean + targetMean));
}
