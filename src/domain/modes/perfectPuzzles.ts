/**
 * Rated Perfect Team puzzles, the way a chess site rates tactics puzzles: you
 * and each puzzle have a rating, and solving one is a game between you.
 *
 * - A puzzle is a fixed draw: today's (`d~2026-12-03`) or one of
 *   PUZZLES_PER_POOL draws of a pool (`all-stars~7`), the same for everyone.
 * - The result is a win (you hit the top score, any team that ties counts), a
 *   draw (within PUZZLE_DRAW_MARGIN of it) or a loss.
 * - A puzzle's first rating comes from a ladder of solving strategies, from
 *   "take the best players you can afford" up to "best positions, ignoring
 *   chemistry", each standing at a CPU level's rating. Real players' results
 *   then move it.
 */
import { teamStrength } from "@/domain/simulation/simulation";
import { drawPool } from "@/domain/players/pools";
import { expectedScore } from "@/domain/pvp/rating";
import { withSeed } from "@/domain/rng";
import { ROSTER_POSITIONS } from "@/domain/types";
import {
  bestTeam,
  costOf,
  PERFECT_BUDGET,
  PERFECT_MIN_PRICE,
  PERFECT_ROSTER,
  perfectRoster,
  perfectScore,
  pricePool,
  type PricedPlayer,
} from "./perfectTeam";

/** How many rated draws each pool has. */
export const PUZZLES_PER_POOL = 30;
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
}

/** A number from a string, the same everywhere: picks today's pool. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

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
    if (!DATE.test(tail) || tail > today) return null;
    return { id, category: pools[hash(`perfect-${tail}`) % pools.length], seed: `perfect-team-${tail}`, daily: true };
  }
  const n = Number(tail);
  if (!pools.includes(head) || !Number.isInteger(n) || n < 1 || n > PUZZLES_PER_POOL || String(n) !== tail) return null;
  return { id, category: head, seed: `perfect-team-${head}-${n}`, daily: false };
}

/** The puzzle's players and prices. */
export function puzzlePlayers(ref: PuzzleRef): PricedPlayer[] {
  return withSeed(ref.seed, () => pricePool(drawPool(ref.category)));
}

/** Win, draw or loss for a team score against the best one. */
export function puzzleResult(score: number, best: number): PuzzleResult {
  if (score >= best - SAME) return 1;
  if (best - score <= PUZZLE_DRAW_MARGIN + SAME) return 0.5;
  return 0;
}

/** Rating points a result moves the solver (the puzzle moves the other way, with its own K). */
export function puzzleRatingChange(solver: number, puzzle: number, result: PuzzleResult, k: number): number {
  return Math.round(k * (result - expectedScore(solver - puzzle)));
}

// ── The ladder of strategies a puzzle's first rating comes from ───────────

/** Greedy: the first player `rank` puts top that still leaves $1 for every open spot. */
function greedy(priced: PricedPlayer[], rank: (p: PricedPlayer, picked: PricedPlayer[]) => number): PricedPlayer[] {
  const picked: PricedPlayer[] = [];
  while (picked.length < PERFECT_ROSTER) {
    const left = PERFECT_BUDGET - costOf(picked);
    const after = PERFECT_ROSTER - picked.length - 1;
    const options = priced.filter((p) => !picked.includes(p) && p.price <= left - after * PERFECT_MIN_PRICE);
    if (options.length === 0) break;
    options.sort((a, b) => rank(b, picked) - rank(a, picked) || a.price - b.price);
    picked.push(options[0]);
  }
  return picked;
}

/** The best affordable five by some measure: every combination, tried. */
function bestBy(priced: PricedPlayer[], measure: (picks: PricedPlayer[]) => number): PricedPlayer[] {
  let best: PricedPlayer[] = [];
  let top = -Infinity;
  const pick: PricedPlayer[] = [];
  const walk = (start: number, spent: number) => {
    if (pick.length === PERFECT_ROSTER) {
      const m = measure(pick);
      if (m > top) [best, top] = [[...pick], m];
      return;
    }
    for (let i = start; i < priced.length; i++) {
      if (spent + priced[i].price > PERFECT_BUDGET) continue;
      pick.push(priced[i]);
      walk(i + 1, spent + priced[i].price);
      pick.pop();
    }
  };
  walk(0, 0);
  return best;
}

/** Scarce positions first: the best affordable player for C, then PF, SF, SG, PG. */
function positionsFirst(priced: PricedPlayer[]): PricedPlayer[] {
  const order = [...ROSTER_POSITIONS].reverse();
  return greedy(priced, (p, picked) => {
    const want = order[picked.length];
    return p.player.rating + (p.player.positions.includes(want) ? 100 : 0);
  });
}

/** Each strategy and the rating it plays at (the CPU levels' ratings, Rookie to Superstar). */
export const PUZZLE_SOLVERS: {
  name: string;
  rating: number;
  solve: (priced: PricedPlayer[], category: string) => PricedPlayer[];
}[] = [
  { name: "Best players first", rating: 300, solve: (p) => greedy(p, (x) => x.player.rating) },
  {
    name: "Spread the money",
    rating: 600,
    solve: (p) =>
      greedy(p, (x, picked) => {
        const fair = Math.ceil((PERFECT_BUDGET - costOf(picked)) / (PERFECT_ROSTER - picked.length)) + 1;
        return x.player.rating - (x.price > fair ? 100 : 0);
      }),
  },
  { name: "Fill the positions", rating: 900, solve: (p) => positionsFirst(p) },
  {
    name: "Best total rating",
    rating: 1200,
    solve: (p) => bestBy(p, (picks) => picks.reduce((s, x) => s + x.player.rating, 0)),
  },
  {
    name: "Best positions, no chemistry",
    rating: 1500,
    solve: (p) => bestBy(p, (picks) => teamStrength(perfectRoster(picks))),
  },
];

/**
 * A puzzle's first rating: the rating at which the ladder's results are what
 * you'd expect (each strategy scores 1, ½ or 0 against it). Every strategy
 * winning puts it at the bottom; every one losing, at the top.
 */
export function puzzleStartRating(priced: PricedPlayer[], category: string): number {
  const best = bestTeam(priced, category).score;
  const results = PUZZLE_SOLVERS.map((s) => {
    const picks = s.solve(priced, category);
    const score = picks.length === PERFECT_ROSTER ? perfectScore(picks, category) : 0;
    return { rating: s.rating, result: puzzleResult(score, best) };
  });
  const total = results.reduce((sum, r) => sum + r.result, 0);
  // Above the root the strategies do better than expected, below it worse.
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
