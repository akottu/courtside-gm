/**
 * Blacktop mode: 3v3 streetball, game to 21.
 *
 * - 3 roster slots: Guard (G), Wing (W), Big (B)
 * - $15 budget, 6-player pool (3 per team)
 * - Scoring: 1s inside the arc, 2s outside — first to 21 wins
 * - One game. The winner is drawn with the same odds the two teams would have
 *   in a best-of-7 standard series, so a single game is just as decisive.
 */

import { random, restartStreams } from "@/domain/rng";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { cachedSpread, luckWinProbability, playersOf } from "@/domain/simulation/luck";
import type { Player, RosterEntry } from "@/domain/types";

// ── Constants ──────────────────────────────────────────────────────
export const BLACKTOP_ROSTER_SIZE = 3;
export const BLACKTOP_BUDGET = 15;
export const BLACKTOP_POOL_SIZE = 6; // 3 per team
export const BLACKTOP_POSITIONS = ["G", "W", "B"] as const;
export const BLACKTOP_POSITION_LABELS: Record<string, string> = {
  G: "Guard",
  W: "Wing",
  B: "Big",
};

/** Map standard positions to blacktop positions for penalty calculation. */
const STANDARD_TO_BLACKTOP: Record<string, string> = {
  PG: "G",
  SG: "G",
  SF: "W",
  PF: "B",
  C: "B",
};

/** Blacktop slot index → blacktop position. */
export function blacktopSlotPosition(slotIndex: number): string {
  return BLACKTOP_POSITIONS[slotIndex] ?? "G";
}

/**
 * Position penalty for a player in a blacktop slot.
 * Natural fit = 0, one step away = 2, two steps = 5.
 */
export function blacktopPenalty(playerPositions: string[], slotIndex: number): number {
  const target = BLACKTOP_POSITIONS[slotIndex];
  if (!target) return 0;

  // Convert player's positions to blacktop equivalents
  const btPositions = new Set(playerPositions.map((p) => STANDARD_TO_BLACKTOP[p] ?? "W"));

  if (btPositions.has(target)) return 0; // natural fit

  // One step away (G↔W or W↔B)
  const neighbors: Record<string, string[]> = { G: ["W"], W: ["G", "B"], B: ["W"] };
  for (const n of neighbors[target] ?? []) {
    if (btPositions.has(n)) return 2;
  }
  // Two steps (G↔B)
  return 5;
}

/**
 * Find the optimal assignment of 3 players to 3 blacktop slots.
 * Only 6 permutations, so brute force is fine.
 */
export function optimalBlacktopAssignment(players: Player[]): number[] {
  const n = Math.min(players.length, 3);
  if (n === 0) return [];
  if (n === 1) return [0]; // only one option

  const perms =
    n === 2
      ? [
          [0, 1],
          [1, 0],
        ]
      : [
          [0, 1, 2],
          [0, 2, 1],
          [1, 0, 2],
          [1, 2, 0],
          [2, 0, 1],
          [2, 1, 0],
        ];

  let bestPerm = perms[0];
  let bestScore = -Infinity;

  for (const perm of perms) {
    let score = 0;
    for (let slot = 0; slot < n; slot++) {
      const player = players[perm[slot]];
      score += player.rating - blacktopPenalty(player.positions, slot);
    }
    if (score > bestScore) {
      bestScore = score;
      bestPerm = perm;
    }
  }

  // Result: assignment[slot] = index in players array
  return bestPerm;
}

// ── Simulation ─────────────────────────────────────────────────────

export interface BlacktopGameResult {
  game: number;
  userScore: number;
  cpuScore: number;
  userWin: boolean;
}

export interface BlacktopSeriesResult {
  games: BlacktopGameResult[];
  userWins: number;
  cpuWins: number;
  winner: "user" | "cpu";
}

/**
 * Team strength used by the sim: average rating after blacktop position
 * penalties, plus the same chemistry boost standard drafts get.
 */
export function blacktopTeamStrength(roster: (RosterEntry | null)[], category?: string): number {
  return blacktopEffectiveAverage(roster) + chemistryBoost(roster, category);
}

/** Average rating after blacktop position penalties (no chemistry). */
function blacktopEffectiveAverage(roster: (RosterEntry | null)[]): number {
  const ratings = roster.map((slot, i) => {
    if (!slot) return 0;
    return slot.player.rating - blacktopPenalty(slot.player.positions, i);
  });
  const filled = ratings.filter((r) => r > 0);
  if (filled.length === 0) return 0;
  return filled.reduce((a, b) => a + b, 0) / filled.length;
}

/**
 * Simulate one blacktop game (first to 21, 1s and 2s).
 *
 * Each "possession" one team scores 0, 1, or 2 points based on their
 * team strength. Higher strength → more likely to score, and more
 * likely to hit a 2 instead of a 1.
 */
export function simulateBlacktopGame(
  userStrength: number,
  cpuStrength: number,
  game: number,
  prefix = "bt",
): BlacktopGameResult {
  let userScore = 0;
  let cpuScore = 0;
  let possession = 0;

  // Alternate possessions, home team (user in games 1 & 3) goes first
  const userFirst = game !== 2;

  while (userScore < 21 && cpuScore < 21) {
    const isUserPoss = userFirst ? possession % 2 === 0 : possession % 2 === 1;
    const strength = isUserPoss ? userStrength : cpuStrength;

    // Score probability scales with strength (60-95 rating range)
    // Base scoring chance ~55%, plus strength bonus
    const scoreChance = 0.45 + (strength / 100) * 0.25;
    const twoChance = 0.25 + (strength / 100) * 0.15; // chance a made basket is a 2

    const roll = random(`${prefix}:g${game}:p${possession}`);
    if (roll < scoreChance) {
      const shotRoll = random(`${prefix}:g${game}:s${possession}`);
      const points = shotRoll < twoChance ? 2 : 1;
      if (isUserPoss) userScore += points;
      else cpuScore += points;
    }
    possession++;

    // Safety cap to prevent infinite games
    if (possession > 200) break;
  }

  // Handle ties (unlikely but possible with 2-pointers)
  if (userScore === cpuScore) {
    if (random(`${prefix}:g${game}:ot`) < 0.5) userScore++;
    else cpuScore++;
  }

  return { game, userScore, cpuScore, userWin: userScore > cpuScore };
}

/** The biggest gap these two rosters' players allow (src/domain/simulation/luck): the best three against the rest. */
export function blacktopSpread(userRoster: (RosterEntry | null)[], cpuRoster: (RosterEntry | null)[]): number {
  return cachedSpread("bt", playersOf(userRoster, cpuRoster), BLACKTOP_ROSTER_SIZE, (team) => {
    const seat = optimalBlacktopAssignment(team);
    return blacktopEffectiveAverage(seat.map((i) => ({ player: team[i], paid: 0, userBid: 0, cpuBid: 0 })));
  });
}

/**
 * Play one blacktop game. Who wins is decided with the best-of-7 series odds
 * for these two strengths; the possession-by-possession game only supplies a
 * realistic score, flipped if it disagrees with the drawn winner.
 * Returned in series shape (1-0) so saving and display stay uniform.
 */
export function simulateBlacktopSeries(
  userRoster: (RosterEntry | null)[],
  cpuRoster: (RosterEntry | null)[],
  category?: string,
  streamPrefix?: string,
): BlacktopSeriesResult {
  const prefix = streamPrefix ?? "bt";
  if (!streamPrefix) {
    restartStreams("bt:");
  }

  const userStrength = blacktopTeamStrength(userRoster, category);
  const cpuStrength = blacktopTeamStrength(cpuRoster, category);

  const userWinsGame =
    random(`${prefix}:winner`) < luckWinProbability(userStrength - cpuStrength, blacktopSpread(userRoster, cpuRoster));
  let result = simulateBlacktopGame(userStrength, cpuStrength, 1, prefix);
  if (result.userWin !== userWinsGame) {
    result = { ...result, userScore: result.cpuScore, cpuScore: result.userScore, userWin: userWinsGame };
  }

  return {
    games: [result],
    userWins: userWinsGame ? 1 : 0,
    cpuWins: userWinsGame ? 0 : 1,
    winner: userWinsGame ? "user" : "cpu",
  };
}
