/**
 * Rated Perfect Team puzzles, the way a chess site rates tactics puzzles: you
 * and each puzzle have a rating, and solving one is a game between you.
 *
 * - A puzzle is a fixed draw: today's (`d~2026-12-03`) or one of
 *   PUZZLES_PER_POOL draws of a pool (`all-stars~7`), the same for everyone.
 * - The result is a win (you hit the top score, any team that ties counts), a
 *   draw (within PUZZLE_DRAW_MARGIN of it) or a loss.
 * - A puzzle's first rating comes from the seven CPU levels solving it, each
 *   misjudging players the way it does in every mode, at its own rating
 *   (Rookie 300 to Legend 2100). Bots and real players' results then move it.
 */
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { gauss, skillAt } from "@/domain/cpu/cpuBrain";
import { onePerPlayer, shuffle } from "@/domain/players/categories";
import { drawPool, getPool } from "@/domain/players/pools";
import { CPU_START_RATINGS, expectedScore } from "@/domain/pvp/rating";
import { withSeed } from "@/domain/rng";
import {
  bestTeam,
  costOf,
  PERFECT_BUDGET,
  PERFECT_ROSTER,
  perfectScore,
  pricePool,
  type PricedPlayer,
} from "./perfectTeam";

/** How many rated draws each pool has, on each board. */
export const PUZZLES_PER_POOL = 200;
/** A puzzle's board: the players to choose from. */
export const PERFECT_BOARD = 15;
/** The board before PERFECT_BOARD: a regular draft pool (10). Puzzles drawn on it keep it, so their ratings fit. */
export const OLD_BOARD = 10;
/**
 * Pool puzzles numbered from here (201 to 400) are drawn on the PERFECT_BOARD board and are the ones offered now;
 * 1 to 200 keep the old one, so the attempts and ratings they've earned stay true.
 */
export const POOL_PUZZLE_FIRST = PUZZLES_PER_POOL + 1;
/** Daily puzzles from this Eastern day on get the PERFECT_BOARD board; earlier days keep theirs. */
export const PERFECT_BOARD_FROM = "2026-12-26";
/** The number a pool puzzle on the current board takes, for a random `r` in [0, 1). */
export const offeredPuzzleNumber = (r: number) => POOL_PUZZLE_FIRST + Math.floor(r * PUZZLES_PER_POOL);
/** Within this many points of perfect is a draw. */
export const PUZZLE_DRAW_MARGIN = 1;
/** How far one result moves a puzzle's rating (everyone plays it, so each result says little). */
export const PUZZLE_K = 32;
/** Puzzle ratings stay inside the CPU levels' range, with room either side. */
export const PUZZLE_RATING_MIN = 100;
export const PUZZLE_RATING_MAX = 2300;
/** Two scores this close are the same score. */
const SAME = 1e-9;

export type PuzzleResult = 1 | 0.5 | 0;

export interface PuzzleRef {
  id: string;
  category: string;
  /** The seed its players and prices are drawn from. */
  seed: string;
  daily: boolean;
  /** How many players it deals: PERFECT_BOARD, or OLD_BOARD for puzzles drawn before it. */
  board: number;
}

/** A number from a string, the same everywhere: picks today's pool. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A YYYY-MM-DD that names a real day (no 2025-02-30, no month 13, no year 0000). */
function isCalendarDate(day: string): boolean {
  if (!DATE.test(day)) return false;
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === day;
}

export const dailyPuzzleId = (day: string) => `d~${day}`;
export const poolPuzzleId = (category: string, n: number) => `${category}~${n}`;

/**
 * What a puzzle id stands for, or null if it isn't one. `pools` is the list a
 * pool puzzle may come from (viablePools); `today` (Eastern, YYYY-MM-DD) keeps
 * daily puzzles from running ahead.
 */
export function parsePuzzleId(id: string, pools: string[], today: string): PuzzleRef | null {
  const [head, tail, extra] = id.split("~");
  if (!head || !tail || extra !== undefined || pools.length === 0) return null;
  if (head === "d") {
    if (!isCalendarDate(tail) || tail > today) return null;
    const board = tail >= PERFECT_BOARD_FROM ? PERFECT_BOARD : OLD_BOARD;
    return {
      id,
      category: pools[hash(`perfect-${tail}`) % pools.length],
      seed: `perfect-team-${tail}`,
      daily: true,
      board,
    };
  }
  const n = Number(tail);
  if (!pools.includes(head) || !Number.isInteger(n) || n < 1 || n > 2 * PUZZLES_PER_POOL || String(n) !== tail)
    return null;
  const board = n >= POOL_PUZZLE_FIRST ? PERFECT_BOARD : OLD_BOARD;
  return { id, category: head, seed: `perfect-team-${head}-${n}`, daily: false, board };
}

/** How many draws a puzzle gets to find players with a five that fits the budget (one almost always does). */
const PUZZLE_DRAWS = 20;

/** Some five of these fit the budget: the five cheapest do. */
const someFiveFits = (priced: PricedPlayer[]) =>
  costOf([...priced].sort((a, b) => a.price - b.price).slice(0, PERFECT_ROSTER)) <= PERFECT_BUDGET;

/**
 * The puzzle's players and prices. A draw where no five fit the budget (several
 * players sharing the top rating keep even the by-rank prices too dear) can't
 * be solved, so the puzzle draws again under the same seed until one fits.
 */
export function puzzlePlayers(ref: PuzzleRef): PricedPlayer[] {
  const draw = () => (ref.board === OLD_BOARD ? drawPool(ref.category) : drawBoard(ref.category, ref.board));
  return withSeed(ref.seed, () => {
    let priced = pricePool(draw());
    for (let i = 1; i < PUZZLE_DRAWS && !someFiveFits(priced); i++) priced = pricePool(draw());
    return priced;
  });
}

const POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;
/**
 * A board of `size` players from the pool, one version of each: the same number at each first position (three
 * each for 15), topped up from the rest when a position runs short, in a shuffled order.
 */
function drawBoard(category: string, size: number): ReturnType<typeof drawPool> {
  const pool = onePerPlayer(getPool(category));
  const per = Math.floor(size / POSITIONS.length);
  const byPosition = POSITIONS.map((pos) => shuffle(pool.filter((p) => p.positions[0] === pos)));
  const board = byPosition.flatMap((players) => players.splice(0, per));
  for (const p of shuffle(byPosition.flat())) {
    if (board.length >= size) break;
    board.push(p);
  }
  return shuffle(board);
}

/** Win, draw or loss for a power against the best one. */
export function puzzleResult(score: number, best: number): PuzzleResult {
  if (score >= best - SAME) return 1;
  if (best - score <= PUZZLE_DRAW_MARGIN + SAME) return 0.5;
  return 0;
}

/** Rating points a result moves the solver (the puzzle moves the other way, with its own K). */
export function puzzleRatingChange(solver: number, puzzle: number, result: PuzzleResult, k: number): number {
  return Math.round(k * (result - expectedScore(solver - puzzle)));
}

// ── The CPU levels solve every puzzle ─────────────────────────────────

/**
 * How sharp each CPU level is at Perfect Team, 0 to 1, the scale every mode's
 * CPU uses (src/domain/cpu/cpuBrain skillAt): a level misjudges each player's
 * rating by its eye's error, then builds the best team it sees. Legend sees
 * the true ratings, so always finds a perfect team.
 */
export const PUZZLE_CPU_SKILL: Record<CpuTier, number> = {
  rookie: 0,
  pro: 0.3,
  starter: 0.45,
  "all-star": 0.6,
  superstar: 0.72,
  "hall-of-fame": 0.85,
  legend: 1,
};
/** Tries each level gets at a puzzle when rating it (each misjudges differently). */
export const PUZZLE_CPU_TRIES = 4;

/**
 * The five a CPU level picks: every player's rating off by its eye's fixed
 * error for this try (`key`), then the best affordable team by those ratings.
 * Returned as the real players.
 */
export function cpuPuzzlePicks(priced: PricedPlayer[], category: string, tier: CpuTier, key: string): PricedPlayer[] {
  const eye = skillAt(PUZZLE_CPU_SKILL[tier]).eye;
  if (eye <= 0) return bestTeam(priced, category).picks;
  const seen = priced.map((p) => ({
    ...p,
    player: { ...p.player, rating: p.player.rating + eye * gauss(`${key}:${tier}:${p.player.id}`) },
  }));
  const picks = bestTeam(seen, category).picks;
  return picks.map((s) => priced.find((p) => p.player.id === s.player.id)!);
}

/** How each CPU level did on a puzzle: one result per try, at that level's rating. */
export function cpuPuzzleResults(
  priced: PricedPlayer[],
  category: string,
  puzzleId: string,
): { tier: CpuTier; rating: number; result: PuzzleResult }[] {
  const best = bestTeam(priced, category).score;
  return CPU_TIER_IDS.flatMap((tier) =>
    Array.from({ length: PUZZLE_CPU_TRIES }, (_, t) => ({
      tier,
      rating: CPU_START_RATINGS[tier],
      result: puzzleResult(perfectScore(cpuPuzzlePicks(priced, category, tier, `${puzzleId}#${t}`), category), best),
    })),
  );
}

/**
 * A puzzle's first rating: the rating at which the CPU levels' results are what
 * you'd expect (each try scores 1, ½ or 0 against it). Every try winning puts
 * it at the bottom; every one but Legend's losing, near the top.
 */
export function puzzleStartRating(priced: PricedPlayer[], category: string, puzzleId: string): number {
  const results = cpuPuzzleResults(priced, category, puzzleId);
  const total = results.reduce((sum, r) => sum + r.result, 0);
  // Above the root the levels do better than expected, below it worse.
  const surplus = (r: number) => total - results.reduce((sum, x) => sum + expectedScore(x.rating - r), 0);
  let lo = PUZZLE_RATING_MIN;
  let hi = PUZZLE_RATING_MAX;
  if (surplus(lo) >= 0) return lo;
  if (surplus(hi) <= 0) return hi;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (surplus(mid) < 0) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/** The candidate nearest the target rating (ties: the first). */
export function nearestPuzzle<T extends { rating: number }>(candidates: T[], target: number): T | null {
  let best: T | null = null;
  for (const c of candidates) if (!best || Math.abs(c.rating - target) < Math.abs(best.rating - target)) best = c;
  return best;
}
