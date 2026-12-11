/**
 * Full GM mode: 13-man NBA roster draft.
 *
 * - 13 roster slots with weighted impact:
 *   Starters (1-5): 1.0x multiplier
 *   6th man: 0.8x, 7th: 0.6x, 8th: 0.4x
 *   Deep bench (9-11): 0.1x each
 *   End of bench (12-13): 0.1x each
 *
 * - $100 budget, 26-player pool (13 per team)
 * - Best-of-7 series (same as standard)
 * - Star system: auto-assigns after draft
 *   Top player → Star (2x multiplier)
 *   Next 2 → Co-Stars (1.5x multiplier)
 */

import { luckyStrengths, scoreNoise } from "@/domain/simulation/simulation";
import { cachedSpread, playersOf } from "@/domain/simulation/luck";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { random, restartStreams } from "@/domain/rng";
import type { Player, RosterEntry } from "@/domain/types";

// ── Constants ──────────────────────────────────────────────────────
export const GM_ROSTER_SIZE = 13;
export const GM_BUDGET = 100;
export const GM_POOL_SIZE = 26; // 13 per team

/** Position labels for 13-man roster slots */
export const GM_POSITIONS = [
  "PG",
  "SG",
  "SF",
  "PF",
  "C", // Starters
  "6th",
  "7th",
  "8th", // Key reserves
  "9th",
  "10th",
  "11th", // Deep bench
  "12th",
  "13th", // End of bench
] as const;

export const GM_POSITION_LABELS: Record<string, string> = {
  PG: "Start PG",
  SG: "Start SG",
  SF: "Start SF",
  PF: "Start PF",
  C: "Start C",
  "6th": "6th Man",
  "7th": "7th Man",
  "8th": "8th Man",
  "9th": "Bench",
  "10th": "Bench",
  "11th": "Bench",
  "12th": "Bench",
  "13th": "Bench",
};

/** Impact multipliers per roster slot index (0-12) */
export const GM_SLOT_WEIGHTS: number[] = [
  1.0,
  1.0,
  1.0,
  1.0,
  1.0, // Starters
  0.8,
  0.6,
  0.4, // Key reserves
  0.2,
  0.2, // Deep bench
  0.1,
  0.1,
  0.1, // Benchwarmers
];

/** Star multipliers applied on top of slot weights */
export const STAR_MULTIPLIER = 2.0;
export const CO_STAR_MULTIPLIER = 1.5;

export interface StarDesignation {
  starIndex: number; // roster slot index of the star
  coStarIndices: number[]; // roster slot indices of co-stars
}

/**
 * Auto-assign star and co-stars based on highest weighted contributions.
 * Star = player with highest (rating * slotWeight), gets 2x multiplier
 * Co-Stars = next 2 highest, get 1.5x multiplier
 */
export function designateStars(roster: (RosterEntry | null)[]): StarDesignation {
  const rated: { index: number; score: number }[] = [];
  for (let i = 0; i < roster.length; i++) {
    if (!roster[i]) continue;
    const player = roster[i]!.player;
    // Raw rating weighted by slot importance
    const score = player.rating * GM_SLOT_WEIGHTS[i];
    rated.push({ index: i, score });
  }
  rated.sort((a, b) => b.score - a.score);

  return {
    starIndex: rated[0]?.index ?? 0,
    coStarIndices: rated.slice(1, 3).map((r) => r.index),
  };
}

/**
 * Calculate team strength for Full GM mode: each player's rating after their
 * slot's position penalty, weighted by slot and star/co-star multipliers,
 * plus the same chemistry boost standard drafts get (a Franchise head coach,
 * `coachTeam`, counting as one more teammate of the players from his team).
 */
export function gmTeamStrength(roster: (RosterEntry | null)[], category?: string, coachTeam?: string): number {
  const stars = designateStars(roster);
  let totalWeightedRating = 0;
  let totalWeight = 0;

  for (let i = 0; i < roster.length; i++) {
    if (!roster[i]) continue;
    const player = roster[i]!.player;
    let weight = GM_SLOT_WEIGHTS[i] ?? 0.1;

    // Apply star/co-star multipliers
    if (i === stars.starIndex) weight *= STAR_MULTIPLIER;
    else if (stars.coStarIndices.includes(i)) weight *= CO_STAR_MULTIPLIER;

    totalWeightedRating += (player.rating - gmPenalty(player.positions, i)) * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return 0;
  return totalWeightedRating / totalWeight + chemistryBoost(roster, category, coachTeam);
}

/** A slot's total impact multiplier: its slot weight, times 2 for the Star or 1.5 for a Co-Star. */
export function gmImpact(
  slotIndex: number,
  stars: StarDesignation,
): { multiplier: number; role: "star" | "costar" | null } {
  const base = GM_SLOT_WEIGHTS[slotIndex] ?? 0.1;
  if (slotIndex === stars.starIndex) return { multiplier: base * STAR_MULTIPLIER, role: "star" };
  if (stars.coStarIndices.includes(slotIndex)) return { multiplier: base * CO_STAR_MULTIPLIER, role: "costar" };
  return { multiplier: base, role: null };
}

/**
 * Position penalty for GM mode — starters (0-4) use standard 5-position system,
 * bench players (5+) have no position penalty (they play flex roles).
 */
export function gmPenalty(playerPositions: string[], slotIndex: number): number {
  if (slotIndex >= 5) return 0; // No penalty for bench spots
  // For starters, use standard position mapping
  const STANDARD_POSITIONS = ["PG", "SG", "SF", "PF", "C"];
  const target = STANDARD_POSITIONS[slotIndex];
  if (!target) return 0;
  if (playerPositions.includes(target)) return 0;

  // Check how far from natural position
  const targetIdx = STANDARD_POSITIONS.indexOf(target);
  let minDist = 5;
  for (const pos of playerPositions) {
    const posIdx = STANDARD_POSITIONS.indexOf(pos);
    if (posIdx >= 0) minDist = Math.min(minDist, Math.abs(targetIdx - posIdx));
  }
  const PENALTY = [0, 2, 5, 8, 12];
  return PENALTY[Math.min(minDist, 4)];
}

/**
 * How much a player gives in a starting spot: his rating less the spot's
 * penalty. Only to break ties, a penalty counts a hair more on a better
 * player (far too little to change any other choice), so of two equal
 * seatings the better player plays his own position (Kareem at C, Embiid at
 * PF), which is also what the Star, counted double, wants.
 */
const seatScore = (p: Player, slot: number) => {
  const penalty = gmPenalty(p.positions, slot);
  return p.rating - penalty - (penalty * p.rating) / 1e6;
};

/**
 * Find optimal assignment of players to GM roster slots.
 * For 13 players, brute force is impossible (13! permutations).
 * Use greedy: assign starters optimally (5! = 120 perms), then fill bench by rating.
 */
export function optimalGmAssignment(players: Player[]): number[] {
  if (players.length <= 5) {
    // Use brute force for 5 or fewer
    return optimalSmall(players, players.length);
  }

  // Sort all players by rating descending
  const indexed = players.map((p, i) => ({ player: p, origIdx: i }));
  indexed.sort((a, b) => b.player.rating - a.player.rating);

  // Pick top 5 by rating for starter spots, optimize their positions
  const starterCandidates = indexed.slice(0, 5);
  const benchPlayers = indexed.slice(5);

  // Brute force optimal starter assignment (5! = 120)
  const perms = permutations([0, 1, 2, 3, 4]);
  let bestPerm = perms[0];
  let bestScore = -Infinity;

  for (const perm of perms) {
    let score = 0;
    for (let slot = 0; slot < 5; slot++) {
      const player = starterCandidates[perm[slot]].player;
      score += seatScore(player, slot);
    }
    if (score > bestScore) {
      bestScore = score;
      bestPerm = perm;
    }
  }

  // Build assignment: slot → original index in players array
  const assignment: number[] = Array(players.length).fill(-1);

  // Starters
  for (let slot = 0; slot < 5; slot++) {
    assignment[slot] = starterCandidates[bestPerm[slot]].origIdx;
  }

  // Bench: sorted by rating (highest first gets 6th man, etc.)
  for (let i = 0; i < benchPlayers.length; i++) {
    assignment[5 + i] = benchPlayers[i].origIdx;
  }

  return assignment;
}

/**
 * Five or fewer players: the best spots among the five starting ones (not
 * just the first few), so three players are a PG, a PF and a C if that's what
 * they are. assignment[slot] is the player's index, or -1 for an open spot.
 */
function optimalSmall(players: Player[], n: number): number[] {
  if (n === 0) return [];
  const slots = [0, 1, 2, 3, 4];
  let best: number[] = slots.map(() => -1);
  let bestScore = -Infinity;
  // Every way to give the n players n of the five spots, in order.
  for (const perm of permutations(slots)) {
    const chosen = perm.slice(0, n);
    let score = 0;
    chosen.forEach((slot, i) => (score += seatScore(players[i], slot)));
    if (score > bestScore) {
      bestScore = score;
      best = slots.map((slot) => chosen.indexOf(slot));
    }
  }
  return best;
}

function permutations(arr: number[]): number[][] {
  if (arr.length <= 1) return [arr];
  const result: number[][] = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const perm of permutations(rest)) {
      result.push([arr[i], ...perm]);
    }
  }
  return result;
}

// ── Facilities ─────────────────────────────────────────────────────
// Money left after the draft goes into facilities: a flat boost to the whole
// team's strength. Tiers are priced so each one is worth slightly more than
// the roster strength it costs to save that much, and past $40 saving costs
// more than it gives, so banking money is a real choice, never a free win.

export interface Facility {
  /** Least money left to earn it. */
  min: number;
  name: string;
  /** Added to team strength. */
  bonus: number;
}

export const FACILITY_TIERS: Facility[] = [
  { min: 0, name: "No facilities", bonus: 0 },
  { min: 5, name: "Practice Gym", bonus: 1 },
  { min: 10, name: "Training Staff", bonus: 2 },
  { min: 20, name: "Performance Lab", bonus: 3 },
  { min: 30, name: "Sports Science Center", bonus: 4 },
  { min: 40, name: "Elite Campus", bonus: 5 },
];

/** The facility a team gets with this much money left. */
export function facilityFor(moneyLeft: number): Facility {
  let tier = FACILITY_TIERS[0];
  for (const t of FACILITY_TIERS) if (moneyLeft >= t.min) tier = t;
  return tier;
}

// ── Simulation ─────────────────────────────────────────────────────

/** A set of players seated as well as they can be, as a Full GM roster. */
export function seatGm(players: Player[]): (RosterEntry | null)[] {
  const assignment = optimalGmAssignment(players);
  return Array.from({ length: GM_ROSTER_SIZE }, (_, slot) => {
    const i = assignment[slot];
    const player = i === undefined || i < 0 ? undefined : players[i];
    return player ? { player, paid: 0, userBid: 0, cpuBid: 0 } : null;
  });
}

/** The biggest gap these two rosters' players allow (src/domain/simulation/luck): the best 13 against the rest. */
export function gmSpread(userRoster: (RosterEntry | null)[], cpuRoster: (RosterEntry | null)[]): number {
  return cachedSpread("gm", playersOf(userRoster, cpuRoster), GM_ROSTER_SIZE, (team) => gmTeamStrength(seatGm(team)));
}

export interface GmGameResult {
  game: number;
  userScore: number;
  cpuScore: number;
  userWin: boolean;
  userHomeCourt: boolean;
}

export interface GmSeriesResult {
  games: GmGameResult[];
  userWins: number;
  cpuWins: number;
  winner: "user" | "cpu";
  userStars: StarDesignation;
  cpuStars: StarDesignation;
}

const HOME_COURT_BONUS = 2;
const USER_HOME_GAMES = new Set([1, 2, 5, 7]);
const SCORE_BASE = 70;
const SCORE_STRENGTH_FACTOR = 0.7;

export function simulateGmGame(userStrength: number, cpuStrength: number, game: number, prefix = "gm"): GmGameResult {
  const userHomeCourt = USER_HOME_GAMES.has(game);
  const userVariance = scoreNoise(`${prefix}:user:${game}`);
  const cpuVariance = scoreNoise(`${prefix}:cpu:${game}`);
  let userScore = Math.round(
    SCORE_BASE + userStrength * SCORE_STRENGTH_FACTOR + userVariance + (userHomeCourt ? HOME_COURT_BONUS : 0),
  );
  let cpuScore = Math.round(
    SCORE_BASE + cpuStrength * SCORE_STRENGTH_FACTOR + cpuVariance + (!userHomeCourt ? HOME_COURT_BONUS : 0),
  );
  if (userScore === cpuScore) {
    if (random(`${prefix}:${game}`) < 0.5) userScore++;
    else cpuScore++;
  }
  return { game, userScore, cpuScore, userWin: userScore > cpuScore, userHomeCourt };
}

/**
 * Simulate a best-of-7 series with Full GM rosters.
 */
export function simulateGmSeries(
  userRoster: (RosterEntry | null)[],
  cpuRoster: (RosterEntry | null)[],
  streamPrefix?: string,
  category?: string,
  /** Each side's money left after the draft, spent on facilities. */
  moneyLeft?: { user: number; cpu: number },
  /** Franchise: each side's head coach's team, for chemistry (gmTeamStrength). */
  coachTeams?: { user?: string; cpu?: string },
): GmSeriesResult {
  const prefix = streamPrefix ?? "gm";
  if (!streamPrefix) restartStreams("gm:");

  const [userStrength, cpuStrength] = luckyStrengths(
    gmTeamStrength(userRoster, category, coachTeams?.user) + facilityFor(moneyLeft?.user ?? 0).bonus,
    gmTeamStrength(cpuRoster, category, coachTeams?.cpu) + facilityFor(moneyLeft?.cpu ?? 0).bonus,
    gmSpread(userRoster, cpuRoster),
  );
  const userStars = designateStars(userRoster);
  const cpuStars = designateStars(cpuRoster);

  const games: GmGameResult[] = [];
  let userWins = 0;
  let cpuWins = 0;
  let game = 1;

  while (userWins < 4 && cpuWins < 4 && game <= 7) {
    const result = simulateGmGame(userStrength, cpuStrength, game, prefix);
    games.push(result);
    if (result.userWin) userWins++;
    else cpuWins++;
    game++;
  }

  return { games, userWins, cpuWins, winner: userWins > cpuWins ? "user" : "cpu", userStars, cpuStars };
}
