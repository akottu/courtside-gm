/**
 * How much luck a series has, measured against the players actually dealt.
 *
 * The better-drafted team's chance depends on its edge in team strength
 * (the gap) and on how big an edge was even possible with these players
 * (the spread: the best team you could build from everyone on both
 * rosters, against the team made of everyone left over):
 *
 *   - a 0.5 gap wins 55%, whatever the players;
 *   - a perfect draft (a gap as big as the spread) wins 99.9%;
 *   - in between, the chance climbs smoothly, on a curve fitted to those two
 *     points for this spread.
 *
 * A set where everyone is about as good as everyone else (a GOAT Debate
 * pool) counts as a spread of at least MIN_SPREAD, so a tiny edge there
 * isn't treated as a perfect draft.
 */
import { optimalAssignment, penaltyForSlot } from "@/domain/draft/positionPenalty";
import type { Player, Roster } from "@/domain/types";

export const LUCK = {
  /** A gap this big … */
  anchorGap: 0.5,
  /** … wins this often. */
  anchorWin: 0.55,
  /** A perfect draft wins this often. */
  perfectWin: 0.999,
  /** The spread never counts as smaller than this. */
  minSpread: 5,
};

const logit = (p: number) => Math.log(p / (1 - p));
const logistic = (x: number) => 1 / (1 + Math.exp(-x));

/**
 * The curve for one spread S: logit(win) = A·(e^{k·gap} − 1), with A and k
 * set so the two anchors hold. k > 0 (the chance climbs faster as the gap
 * grows) when the spread is small; k < 0 when it's very wide.
 */
function curve(spread: number): { a: number; k: number } {
  const s = Math.max(LUCK.minSpread, spread);
  const low = logit(LUCK.anchorWin);
  const high = logit(LUCK.perfectWin);
  const g0 = LUCK.anchorGap;
  const ratio = high / low;
  const f = (k: number) => (Math.abs(k) < 1e-9 ? s / g0 - ratio : Math.expm1(k * s) / Math.expm1(k * g0) - ratio);
  let lo = -5;
  let hi = 5;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  const k = (lo + hi) / 2;
  const a = Math.abs(k) < 1e-9 ? low / g0 : low / Math.expm1(k * g0);
  return { a, k };
}

const curves = new Map<number, { a: number; k: number }>();
function curveFor(spread: number) {
  const key = Math.round(Math.max(LUCK.minSpread, spread) * 100) / 100;
  let c = curves.get(key);
  if (!c) {
    c = curve(key);
    curves.set(key, c);
  }
  return c;
}

/** The chance the stronger-by-`gap` side wins (gap may be negative), for a set with this spread. */
export function luckWinProbability(gap: number, spread: number): number {
  if (gap === 0) return 0.5;
  const { a, k } = curveFor(spread);
  const g = Math.abs(gap);
  const x = Math.abs(k) < 1e-9 ? a * g : a * Math.expm1(k * g);
  const p = Math.min(0.9999, Math.max(0.5, logistic(x)));
  return gap > 0 ? p : 1 - p;
}

// ── Spread: the biggest gap these players allow ─────────────────────

/** Calls `visit` with every way to choose `k` of `n` indexes (n is small: 12 at most). */
function choose(n: number, k: number, visit: (picked: number[]) => void, start = 0, picked: number[] = []): void {
  if (picked.length === k) {
    visit(picked);
    return;
  }
  for (let i = start; i <= n - (k - picked.length); i++) {
    picked.push(i);
    choose(n, k, visit, i + 1, picked);
    picked.pop();
  }
}

/**
 * Spread for a split of `players` into two teams of `size`, with `strength`
 * scoring a team (best seating). Exact over every split when there are 12
 * players or fewer; otherwise the top half by rating against the rest.
 */
export function spreadOf(players: Player[], size: number, strength: (team: Player[]) => number): number {
  if (players.length < 2 || size <= 0) return LUCK.minSpread;
  const n = players.length;
  const k = Math.min(size, Math.floor(n / 2));
  if (n > 12) {
    const sorted = [...players].sort((a, b) => b.rating - a.rating);
    return strength(sorted.slice(0, k)) - strength(sorted.slice(k));
  }
  let best = -Infinity;
  choose(n, k, (pick) => {
    const inA = new Set(pick);
    const a = pick.map((i) => players[i]);
    const b = players.filter((_, i) => !inA.has(i));
    best = Math.max(best, strength(a) - strength(b));
  });
  return best;
}

/** A standard five's strength with its best seating (missing slots count as zero, like the sim). */
export function standardSeatedStrength(team: Player[], slots = 5): number {
  if (team.length === 0) return 0;
  const perm = optimalAssignment(team);
  let total = 0;
  team.forEach((p, i) => {
    total += Math.max(0, p.rating - penaltyForSlot(p.positions, perm[i]));
  });
  return total / slots;
}

/** Everyone on both rosters. */
export function playersOf(...rosters: Roster[]): Player[] {
  return rosters.flatMap((r) => r.filter((e): e is NonNullable<typeof e> => !!e).map((e) => e.player));
}

const spreadCache = new Map<string, number>();
/** The spread for two standard rosters (cached: the same pair comes up for every game of a series). */
export function standardSpread(userRoster: Roster, cpuRoster: Roster): number {
  const players = playersOf(userRoster, cpuRoster);
  // Ratings are in the key too: the CPU looks ahead with its own (sometimes wrong) idea of them.
  const key = players
    .map((p) => `${p.id}:${p.rating}`)
    .sort()
    .join(",");
  let s = spreadCache.get(key);
  if (s === undefined) {
    s = spreadOf(players, Math.max(userRoster.length, cpuRoster.length), (t) =>
      standardSeatedStrength(t, Math.max(userRoster.length, cpuRoster.length)),
    );
    if (spreadCache.size > 500) spreadCache.clear();
    spreadCache.set(key, s);
  }
  return s;
}

/** spreadOf, remembered by who the players are (and how they're rated) and what kind of team they make. */
export function cachedSpread(
  kind: string,
  players: Player[],
  size: number,
  strength: (team: Player[]) => number,
): number {
  const key = `${kind}|${size}|${players
    .map((p) => `${p.id}:${p.rating}`)
    .sort()
    .join(",")}`;
  let s = spreadCache.get(key);
  if (s === undefined) {
    s = spreadOf(players, size, strength);
    if (spreadCache.size > 500) spreadCache.clear();
    spreadCache.set(key, s);
  }
  return s;
}
