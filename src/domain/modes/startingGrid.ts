/**
 * Starting Five Grid: three team pools down the side, three other pools across
 * the top (honors, eras, jersey numbers). Name a player in both pools for each
 * square. Nine guesses for nine squares; a player can fill only one square.
 *
 * "In a pool" means any season of him is in it, so the answers are exactly
 * what the pool pages (/pools/<id>) list. A day's grid is the same for
 * everyone; practice grids get a fresh seed.
 */
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { allPoolIds, getPoolEntries } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";

export const GRID_SIZE = 3;
export const GRID_GUESSES = 9;
/** Every square has at least this many right answers, so none is a coin flip. */
export const GRID_MIN_ANSWERS = 3;
/** And at most this many, so none is free. */
export const GRID_MAX_ANSWERS = 45;

export interface Grid {
  seed: string;
  rows: string[];
  cols: string[];
}

/** Down the side: the 30 franchises' legends pools. */
export const GRID_ROW_POOLS: string[] = (POOL_GROUPS.find((g) => g.label === "Teams")?.pools ?? []).filter((p) =>
  p.endsWith("-legends"),
);

/** Across the top: honors, decades' stars, and jersey numbers. */
export const GRID_COL_POOLS: string[] = [
  ...["all-stars", "hall-of-fame", "nba-75", "mvps", "all-nba", "all-defense", "roty", "dpoy"],
  ...["scoring-champs", "champions", "finals-mvps", "team-usa", "international", "no-rings"],
  ...["2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars", "1980s-stars", "1970s-stars"],
  ...allPoolIds().filter((p) => p.startsWith("jersey-")),
];

const membersCache = new Map<string, Set<number>>();
/** Every player with any season in the pool. */
export function poolMembers(poolId: string): Set<number> {
  let m = membersCache.get(poolId);
  if (!m) {
    m = new Set(getPoolEntries(poolId).map((e) => e.playerId));
    membersCache.set(poolId, m);
  }
  return m;
}

/** The players who fit a square: in both its row's pool and its column's. */
export function squareAnswers(row: string, col: string): number[] {
  const inCol = poolMembers(col);
  return Array.from(poolMembers(row)).filter((id) => inCol.has(id));
}

const isJersey = (p: string) => p.startsWith("jersey-");

/**
 * The grid for a seed: rows from the team pools, columns from the rest (at
 * most one jersey number, since their squares run small), every square with
 * between GRID_MIN_ANSWERS and GRID_MAX_ANSWERS answers.
 */
export function makeGrid(seed: string): Grid {
  return withSeed(seed, () => {
    const draw = (from: string[], n: number) => {
      const left = [...from];
      const out: string[] = [];
      while (out.length < n && left.length > 0) out.push(left.splice(Math.floor(random("grid") * left.length), 1)[0]);
      return out;
    };
    for (let attempt = 0; attempt < 2000; attempt++) {
      const rows = draw(GRID_ROW_POOLS, GRID_SIZE);
      const cols = draw(GRID_COL_POOLS, GRID_SIZE);
      if (cols.filter(isJersey).length > 1) continue;
      const fits = rows.every((r) =>
        cols.every((c) => {
          const n = squareAnswers(r, c).length;
          return n >= GRID_MIN_ANSWERS && n <= GRID_MAX_ANSWERS;
        }),
      );
      if (fits) return { seed, rows, cols };
    }
    throw new Error(`No grid fits for ${seed}`);
  });
}

export const dailyGridSeed = (day: string) => `grid-${day}`;

/** Whether `playerId` is a right answer for the square. */
export const fitsSquare = (grid: Grid, row: number, col: number, playerId: number) =>
  poolMembers(grid.rows[row]).has(playerId) && poolMembers(grid.cols[col]).has(playerId);

/** One guess: the square, and who was named. */
export interface GridGuess {
  row: number;
  col: number;
  playerId: number;
}

/**
 * Plays guesses in order: a right one fills its square; a wrong one (or a
 * player already used, or a square already filled) only spends the guess.
 * Guesses past GRID_GUESSES don't count.
 */
export function playGrid(grid: Grid, guesses: GridGuess[]): { filled: (number | null)[][]; used: number } {
  const filled: (number | null)[][] = grid.rows.map(() => grid.cols.map(() => null));
  const named = new Set<number>();
  let used = 0;
  for (const g of guesses) {
    if (used >= GRID_GUESSES) break;
    used++;
    if (filled[g.row]?.[g.col] !== null || named.has(g.playerId)) continue;
    if (fitsSquare(grid, g.row, g.col, g.playerId)) {
      filled[g.row][g.col] = g.playerId;
      named.add(g.playerId);
    }
  }
  return { filled, used };
}

/** A share line: the squares filled, then the grid as 🟩 and ⬜. */
export function gridShare(filled: (number | null)[][], day: string | null): string {
  const n = filled.flat().filter((x) => x !== null).length;
  const rows = filled.map((r) => r.map((x) => (x === null ? "⬜" : "🟩")).join("")).join("\n");
  return `Courtside GM · Starting Five Grid${day ? ` · ${day}` : ""}\n${n}/${GRID_SIZE * GRID_SIZE}\n${rows}`;
}

/** A player to name in the search: his years so two players with one name can be told apart. */
export interface NamedPlayer {
  id: number;
  name: string;
  /** "1996–2016", or one year. */
  years: string;
  /** How many pools he's in: how well known, for ordering search results. */
  pools: number;
}

let directory: NamedPlayer[] | null = null;
/** Everyone with a real season in any pool, by name. */
export function playerDirectory(): NamedPlayer[] {
  if (directory) return directory;
  const seen = new Map<number, { name: string; first: number; last: number; pools: Set<string> }>();
  for (const pool of allPoolIds())
    for (const e of getPoolEntries(pool)) {
      if (!e.season) continue;
      const p = seen.get(e.playerId);
      if (!p) seen.set(e.playerId, { name: e.name, first: e.season, last: e.season, pools: new Set([pool]) });
      else {
        p.first = Math.min(p.first, e.season);
        p.last = Math.max(p.last, e.season);
        p.pools.add(pool);
      }
    }
  directory = Array.from(seen.entries())
    .map(([id, p]) => ({
      id,
      name: p.name,
      years: p.first === p.last ? `${p.first}` : `${p.first}–${p.last}`,
      pools: p.pools.size,
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  return directory;
}

/** Lowercase, no accents or punctuation: "Nikola Jokić" and "jokic" match. */
export const normalizeName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .trim();

/**
 * Players whose name matches the search (2+ letters), best first: a name or
 * a part of it starting with the search, then any name containing it; within
 * each, the better known first (more pools).
 */
export function searchPlayers(query: string, limit = 8): NamedPlayer[] {
  const q = normalizeName(query);
  if (q.length < 2) return [];
  const starts: NamedPlayer[] = [];
  const contains: NamedPlayer[] = [];
  for (const p of playerDirectory()) {
    const n = normalizeName(p.name);
    if (n.startsWith(q) || n.split(" ").some((part) => part.startsWith(q))) starts.push(p);
    else if (n.includes(q)) contains.push(p);
  }
  const known = (a: NamedPlayer, b: NamedPlayer) => b.pools - a.pools;
  return [...starts.sort(known), ...contains.sort(known)].slice(0, limit);
}
