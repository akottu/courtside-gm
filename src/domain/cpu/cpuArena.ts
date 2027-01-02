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
import { fitElo } from "./arenaElo";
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
  type ModeDraftOptions,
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

/** What every arena draft starts from: its pool, a Starter's seat, and the mode. */
interface ArenaBase {
  category: string;
  difficulty: "starter";
  mode: ArenaMode;
}

/**
 * How one mode runs in the arena, where it differs from a Standard draft: the draft it deals, who starts, and how
 * a round of bidding goes. The arena's own numbers and random streams, not the rated modes' (src/domain/modes/
 * modeEngines): the levels were tuned on these, and the bots' arena games play them.
 */
interface ArenaSetup {
  /** The fresh draft. Standard: the pool's draw. */
  deal?(base: ArenaBase, poolId: string, seed: string): DraftState;
  /** Set on the draft once both seats are the CPU's (Nomination's first nominator). */
  start?(s: DraftState, seed: string): DraftState;
  /** The whole draft at once, in place of rounds (Sealed List's lists). */
  whole?(s: DraftState, a: Contender, b: Contender): DraftState;
  /** Before each round of bidding (Mystery's hints). */
  beforeRound?(s: DraftState, a: Contender, b: Contender): DraftState;
  /** One round of bidding. Standard: each side's bid at once. */
  round?(s: DraftState, a: Contender, b: Contender, seed: string): DraftState;
}

/** The pool's draw, as a fresh draft with the base options and any more. */
const drawn = (base: ArenaBase, poolId: string, more: Partial<ModeDraftOptions> = {}) =>
  createModeDraft({ ...base, pool: drawPool(poolId), ...more });

/** The whole pool in the seed's order. */
const shuffledPool = (poolId: string, seed: string) =>
  [...getPool(poolId)].sort((a, b) => random(`${seed}:sh:${a.id}`) - random(`${seed}:sh:${b.id}`));

const coinFlip = (stream: string): "user" | "cpu" => (random(stream) < 0.5 ? "user" : "cpu");

const ARENA_SETUPS: Record<ArenaMode, ArenaSetup> = {
  standard: {},
  blacktop: {
    deal: (base, poolId, seed) =>
      createModeDraft({
        ...base,
        pool: shuffledPool(poolId, seed).slice(0, 6),
        rules: "blacktop",
        userBudget: 15,
        cpuBudget: 15,
      }),
  },
  "full-gm": {
    deal: (base, poolId, seed) =>
      createModeDraft({
        ...base,
        pool: shuffledPool(poolId, seed).slice(0, GM_POOL_SIZE),
        rules: "full-gm",
        userBudget: GM_BUDGET,
        cpuBudget: GM_BUDGET,
      }),
  },
  // One side starts $5–15 short; which side alternates with the seed.
  deficit: {
    deal: (base, poolId, seed) => {
      const short = 5 + Math.floor(random(`${seed}:short`) * 11);
      const userShort = random(`${seed}:who`) < 0.5;
      return drawn(base, poolId, {
        userBudget: userShort ? 25 - short : 25,
        cpuBudget: userShort ? 25 : 25 - short,
        economyBudget: 25,
      });
    },
  },
  nomination: { start: (s, seed) => startNomination(s, coinFlip(`${seed}:first`)) },
  "sunk-cost": {
    deal: (base, poolId) => ({
      ...drawn(base, poolId, { userBudget: 50, cpuBudget: 50, economyBudget: 50 }),
      allPay: true,
    }),
  },
  xfactor: { deal: (base, poolId) => withXFactor(drawn(base, poolId)) },
  "second-price": { deal: (base, poolId) => ({ ...drawn(base, poolId), secondPrice: true }) },
  "open-book": {},
  "luxury-tax": {
    deal: (base, poolId) => ({
      ...drawn(base, poolId, { userBudget: 50, cpuBudget: 50, economyBudget: 25 }),
      luxuryTax: true,
    }),
  },
  steal: { deal: (base, poolId) => ({ ...drawn(base, poolId), steal: freshSteals() }) },
  "bidding-war": { round: (s, a, b) => warRound(s, a, b) },
  "sealed-list": { whole: (s, a, b) => settle(resolveSealed(s, sealedList(s, "user", a), sealedList(s, "cpu", b))) },
  "package-deal": { deal: (base, poolId) => ({ ...createPackageDraft(poolId, "starter"), mode: base.mode }) },
  "falling-price": { round: (s, a, b, seed) => fallingRound(s, a, b, seed) },
  downhill: { deal: (base, poolId) => ({ ...drawn(base, poolId), downhill: { user: null, cpu: null } }) },
  // Each side buys its hints on the player up first, as a person would.
  mystery: { beforeRound: (s, a, b) => buyHints(s, a, b) },
  "one-man-show": { deal: (base, poolId) => ({ ...drawn(base, poolId), oneManShow: true }) },
  "snake-draft": {
    deal: (base, poolId, seed) =>
      startSnakeDraft(
        createModeDraft({ ...base, pool: snakeBoard(drawPool(poolId), getPool(poolId)) }),
        coinFlip(`${seed}:first`),
      ),
  },
  mulligan: { deal: (base, poolId) => ({ ...drawn(base, poolId), mulligan: freshMulligans() }) },
  "cut-and-choose": { deal: (base, poolId, seed) => startCutDraft(drawn(base, poolId), coinFlip(`${seed}:first`)) },
  "stock-market": { deal: (base, poolId) => withMarket(drawn(base, poolId)) },
  "franchise-tag": { deal: (base, poolId) => startTagging(drawn(base, poolId)) },
  "pick-auction": { deal: (base, poolId, seed) => startPickAuction(drawn(base, poolId), coinFlip(`${seed}:edge`)) },
  "give-and-take": { deal: (_base, poolId) => createGiveTakeDraft(poolId, "starter") },
  "locker-room": { deal: (base, poolId) => ({ ...drawn(base, poolId), lockerRoom: true }) },
};

function newDraft(mode: ArenaMode, poolId: string, seed: string): DraftState {
  const base: ArenaBase = { category: poolId, difficulty: "starter", mode };
  const deal = ARENA_SETUPS[mode].deal;
  const s = deal ? deal(base, poolId, seed) : drawn(base, poolId);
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
    const setup = ARENA_SETUPS[mode];
    let s = newDraft(mode, poolId, seed);
    if (setup.whole) return setup.whole(s, a, b);
    if (setup.start) s = setup.start(s, seed);
    for (let guard = 0; guard < 400 && s.phase !== "done"; guard++) {
      if (s.phase === "nominating" && s.nomination) {
        const side = s.nomination.next;
        const view = side === "cpu" ? s : flipPerspective(s);
        const pick = play(side === "user" ? a : b, (tier) => cpuNominationFor(view, tier));
        s = pick ? nominate(s, side, pick.id) : settle(s);
      } else if (s.phase === "bidding") {
        if (setup.beforeRound) s = setup.beforeRound(s, a, b);
        s = setup.round ? setup.round(s, a, b, seed) : resolveRound(s, actionFor(s, "user", a), actionFor(s, "cpu", b));
      }
      s = settle(s);
      if (s.phase === "placing") break; // shouldn't happen with no humans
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
