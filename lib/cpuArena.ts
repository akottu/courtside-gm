/**
 * The CPU arena: two CPU tiers draft against each other in a mode, on the
 * real engine, and we read off how likely each side's team is to win the
 * series. scripts/cpu-elo.ts plays every pair of tiers this way, many times
 * per mode, and fits Elo ratings to the results, to check each tier plays at
 * its target strength (Rookie 300 … Legend 2100).
 *
 * Each draft is deterministic for its seed, and the result is the exact
 * series win probability (lib/simulation), not one random series, so the
 * numbers settle with far fewer games.
 */
import { CPU_TIER_IDS, type CpuTier } from "./cpu";
import {
  cpuActionFor,
  createModeDraft,
  flipPerspective,
  nominate,
  cpuNominationFor,
  resolveRound,
  settle,
  startNomination,
  type BidAction,
  type DraftState,
} from "./draft";
import { createPackageDraft, expandPackageRoster } from "./packageDeal";
import { drawPool, getPool } from "./pools";
import { sealedPoolOf, type SealedBid } from "./pvp";
import { resolveSealed } from "./pvpEngine";
import { random, setSeed } from "./rng";
import { chemistryBoost } from "./chemistry";
import { seriesWinProbability, teamStrength } from "./simulation";
import type { Roster } from "./types";

export const ARENA_MODES = [
  "standard",
  "blacktop",
  "deficit",
  "nomination",
  "sunk-cost",
  "second-price",
  "sealed-list",
  "package-deal",
  "falling-price",
  "downhill",
] as const;
export type ArenaMode = (typeof ARENA_MODES)[number];

/** Pools with enough players for every arena mode (Package Deal needs 12). */
const ARENA_POOLS = ["modern-day", "all-stars", "hall-of-fame", "espn-100", "fan-favorites", "athletic-freaks"];

/** The CPU's move for one side of the draft. */
function actionFor(state: DraftState, side: "user" | "cpu", tier: CpuTier): BidAction {
  const view = side === "cpu" ? state : flipPerspective(state);
  return cpuActionFor({ ...view, difficulty: tier }, tier);
}

function newDraft(mode: ArenaMode, poolId: string, seed: string): DraftState {
  const base = { category: poolId, difficulty: "starter" as const };
  let s: DraftState;
  switch (mode) {
    case "blacktop": {
      const pool = [...getPool(poolId)].sort((a, b) => random(`${seed}:bt:${a.id}`) - random(`${seed}:bt:${b.id}`));
      s = createModeDraft({ ...base, pool: pool.slice(0, 6), rules: "blacktop", userBudget: 15, cpuBudget: 15 });
      break;
    }
    case "deficit": {
      // One side starts $5–15 short; which side alternates with the seed.
      const short = 5 + Math.floor(random(`${seed}:short`) * 11);
      const userShort = random(`${seed}:who`) < 0.5;
      s = createModeDraft({
        ...base,
        pool: drawPool(poolId),
        userBudget: userShort ? 25 - short : 25,
        cpuBudget: userShort ? 25 : 25 - short,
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
    case "downhill":
      s = { ...createModeDraft({ ...base, pool: drawPool(poolId) }), downhill: { user: null, cpu: null } };
      break;
    case "package-deal":
      s = createPackageDraft(poolId, "starter");
      break;
    default:
      s = createModeDraft({ ...base, pool: drawPool(poolId) });
  }
  // Nobody here is a person: both sides place their own picks.
  return { ...s, humans: [] };
}

/** Each side's final team strength (chemistry in), from a finished draft. */
function strengths(state: DraftState): [number, number] {
  let user: Roster = state.userRoster;
  let cpu: Roster = state.cpuRoster;
  if (state.packages) {
    user = expandPackageRoster(state, user).roster;
    cpu = expandPackageRoster(state, cpu).roster;
  }
  return [
    teamStrength(user) + chemistryBoost(user, state.category),
    teamStrength(cpu) + chemistryBoost(cpu, state.category),
  ];
}

/** Falling Price between two CPUs: whoever's limit the price reaches first grabs him (a tie goes to the faster reaction). */
function fallingRound(s: DraftState, a: CpuTier, b: CpuTier, seed: string): DraftState {
  const limit = (side: "user" | "cpu", tier: CpuTier) => {
    const act = actionFor(s, side, tier);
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

function sealedList(s: DraftState, side: "user" | "cpu", tier: CpuTier): SealedBid[] {
  const view = side === "cpu" ? s : flipPerspective(s);
  const pool = sealedPoolOf(view);
  return pool.map((player) => {
    const act = cpuActionFor(
      { ...view, currentPlayer: player, queue: pool.filter((p) => p !== player), difficulty: tier },
      tier,
    );
    return { player_id: player.id, passed: act.passed, amount: act.passed ? 0 : act.amount };
  });
}

/**
 * One draft between tier `a` (the "user" side) and tier `b` (the "cpu"
 * side). Returns the chance a's team wins the series.
 */
export function duel(mode: ArenaMode, a: CpuTier, b: CpuTier, seed: string): number {
  setSeed(seed);
  try {
    const poolId = ARENA_POOLS[Math.floor(random(`${seed}:pool`) * ARENA_POOLS.length)];
    let s = newDraft(mode, poolId, seed);
    if (mode === "sealed-list") {
      s = resolveSealed(s, sealedList(s, "user", a), sealedList(s, "cpu", b));
    } else {
      if (mode === "nomination") s = startNomination(s, random(`${seed}:first`) < 0.5 ? "user" : "cpu");
      for (let guard = 0; guard < 400 && s.phase !== "done"; guard++) {
        if (s.phase === "nominating" && s.nomination) {
          const side = s.nomination.next;
          const view = side === "cpu" ? s : flipPerspective(s);
          const pick = cpuNominationFor(view, side === "user" ? a : b);
          s = pick ? nominate(s, side, pick.id) : settle(s);
        } else if (s.phase === "bidding") {
          s =
            mode === "falling-price"
              ? fallingRound(s, a, b, seed)
              : resolveRound(s, actionFor(s, "user", a), actionFor(s, "cpu", b));
        }
        s = settle(s);
        if (s.phase === "placing") break; // shouldn't happen with no humans
      }
    }
    if (s.phase !== "done") return 0.5;
    const [ua, cb] = strengths(s);
    return seriesWinProbability(ua, cb);
  } finally {
    setSeed(null);
  }
}

export interface ArenaResult {
  mode: ArenaMode;
  /** p[i][j]: tier i's average chance to beat tier j (sides swapped half the time). */
  p: number[][];
  /** Fitted Elo, mean pinned to the targets' mean. */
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
export function arena(mode: ArenaMode, games: number, seedBase = "arena"): ArenaResult {
  const n = CPU_TIER_IDS.length;
  const p = Array.from({ length: n }, () => new Array(n).fill(0.5));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let total = 0;
      for (let g = 0; g < games; g++) {
        const seed = `${seedBase}:${mode}:${i}:${j}:${g}`;
        total +=
          g % 2 === 0
            ? duel(mode, CPU_TIER_IDS[i], CPU_TIER_IDS[j], seed)
            : 1 - duel(mode, CPU_TIER_IDS[j], CPU_TIER_IDS[i], seed);
      }
      p[i][j] = total / games;
      p[j][i] = 1 - p[i][j];
    }
  }
  return { mode, p, elo: fitElo(p) };
}

/**
 * Elo ratings that best explain the head-to-head matrix (Bradley–Terry by
 * gradient ascent on the log-likelihood). Elo only measures differences, so
 * the mean is pinned to the targets' mean (1200).
 */
export function fitElo(p: number[][]): number[] {
  const n = p.length;
  const r = new Array(n).fill(0);
  const clamp = (x: number) => Math.min(1 - 1e-6, Math.max(1e-6, x));
  for (let it = 0; it < 20000; it++) {
    const grad = new Array(n).fill(0);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const e = 1 / (1 + Math.pow(10, (r[j] - r[i]) / 400));
        grad[i] += clamp(p[i][j]) - e;
      }
    for (let i = 0; i < n; i++) r[i] += 40 * grad[i];
  }
  const mean = r.reduce((a, b) => a + b, 0) / n;
  const targetMean = Object.values(ELO_TARGETS).reduce((a, b) => a + b, 0) / n;
  return r.map((x) => Math.round(x - mean + targetMean));
}

/** The plain Elo ladder the brief describes: everyone from 1000, K=24, many rounds of the round robin. */
export function eloLadder(p: number[][], rounds = 400, k = 24): number[] {
  const n = p.length;
  const r = new Array(n).fill(1000);
  for (let t = 0; t < rounds; t++)
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const e = 1 / (1 + Math.pow(10, (r[j] - r[i]) / 400));
        r[i] += k * (p[i][j] - e);
        r[j] -= k * (p[i][j] - e);
      }
  return r.map(Math.round);
}
