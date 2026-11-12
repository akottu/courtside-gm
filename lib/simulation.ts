import { chemistryBoost } from "./chemistry";
import { effectiveRating } from "./positionPenalty";
import type { Roster } from "./types";
import { random, restartStreams } from "./rng";

export interface GameResult {
  game: number;
  userScore: number;
  cpuScore: number;
  userWin: boolean;
  userHomeCourt: boolean;
}

export interface SeriesResult {
  games: GameResult[];
  userWins: number;
  cpuWins: number;
  winner: "user" | "cpu";
}

const HOME_COURT_BONUS = 2;
// 2-2-1-1-1 pattern: user hosts games 1, 2, 5, 7; CPU hosts 3, 4, 6.
const USER_HOME_GAMES = new Set([1, 2, 5, 7]);

// Maps average effective rating onto a realistic NBA scoring range. A
// typical drafted roster (~65-85 effective rating) lands around 105-115
// points per game before variance; elite rosters push into the 120s.
const SCORE_BASE = 70;
const SCORE_STRENGTH_FACTOR = 0.7;

export function teamStrength(roster: Roster): number {
  const ratings = roster.map((slot, i) => (slot ? effectiveRating(slot.player.rating, slot.player.positions, i) : 0));
  return ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
}

function projectedScore(strength: number): number {
  return SCORE_BASE + strength * SCORE_STRENGTH_FACTOR;
}

export function simulateGame(userStrength: number, cpuStrength: number, game: number, prefix = "sim"): GameResult {
  const userHomeCourt = USER_HOME_GAMES.has(game);
  // Each team gets independent variance so blowouts can happen naturally
  const userVariance = random(`${prefix}:user:${game}`) * 22 - 11;
  const cpuVariance = random(`${prefix}:cpu:${game}`) * 22 - 11;
  let userScore = Math.round(projectedScore(userStrength) + userVariance + (userHomeCourt ? HOME_COURT_BONUS : 0));
  let cpuScore = Math.round(projectedScore(cpuStrength) + cpuVariance + (!userHomeCourt ? HOME_COURT_BONUS : 0));
  if (userScore === cpuScore) {
    // No ties in basketball — coin flip breaks it.
    if (random(`${prefix}:${game}`) < 0.5) userScore++;
    else cpuScore++;
  }
  return {
    game,
    userScore,
    cpuScore,
    userWin: userScore > cpuScore,
    userHomeCourt,
  };
}

/**
 * @param streamPrefix — unique per series in a bracket so each matchup gets
 *   its own random draws. Default "sim" for 1v1 games (where restartStreams
 *   still resets for determinism).
 */
export function simulateSeries(userRoster: Roster, cpuRoster: Roster, category?: string, streamPrefix?: string): SeriesResult {
  const prefix = streamPrefix ?? "sim";
  if (!streamPrefix) {
    // 1v1 game: restart streams for determinism (same seed → same result).
    // In a bracket, each series passes a unique prefix so we DON'T restart.
    restartStreams("sim:");
  }
  const userStrength = teamStrength(userRoster) + chemistryBoost(userRoster, category);
  const cpuStrength = teamStrength(cpuRoster) + chemistryBoost(cpuRoster, category);

  const games: GameResult[] = [];
  let userWins = 0;
  let cpuWins = 0;
  let game = 1;

  while (userWins < 4 && cpuWins < 4 && game <= 7) {
    const result = simulateGame(userStrength, cpuStrength, game, prefix);
    games.push(result);
    if (result.userWin) userWins++;
    else cpuWins++;
    game++;
  }

  return {
    games,
    userWins,
    cpuWins,
    winner: userWins > cpuWins ? "user" : "cpu",
  };
}
