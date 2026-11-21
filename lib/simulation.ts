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
  const userVariance = random(`${prefix}:user:${game}`) * 2 * SCORE_SPREAD - SCORE_SPREAD;
  const cpuVariance = random(`${prefix}:cpu:${game}`) * 2 * SCORE_SPREAD - SCORE_SPREAD;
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

// Each team's score varies by a uniform ±SCORE_SPREAD around its projection,
// so the margin noise is triangular on [-2·SCORE_SPREAD, 2·SCORE_SPREAD].
// Was ±11, which let clearly better teams lose too often (a +5 team won only
// 81% of series, a +9 team 93%). At ±7: +1 → 64%, +3 → 80%, +5 → 91%,
// +9 → 99%, so close drafts stay live but the better draft usually wins.
// Shared by every mode (Full GM imports it; Blacktop goes through
// seriesWinProbability).
export const SCORE_SPREAD = 7;

/** Chance the user wins one standard game (ignores the rare rounding tie). */
function gameWinProbability(userStrength: number, cpuStrength: number, userHome: boolean): number {
  const edge =
    (userStrength - cpuStrength) * SCORE_STRENGTH_FACTOR + (userHome ? HOME_COURT_BONUS : -HOME_COURT_BONUS);
  const w = 2 * SCORE_SPREAD;
  if (edge >= w) return 1;
  if (edge <= -w) return 0;
  // P(noise > -edge) for a triangular distribution on [-w, w].
  return edge >= 0 ? 1 - (w - edge) ** 2 / (2 * w * w) : (w + edge) ** 2 / (2 * w * w);
}

/**
 * Exact chance the user wins a best-of-7 series under simulateSeries, with
 * the 2-2-1-1-1 home-court pattern. Single-game modes use this as their win
 * probability so one game is exactly as decisive as a full series.
 */
export function seriesWinProbability(userStrength: number, cpuStrength: number): number {
  // dp[u][c] = chance of reaching u user wins and c CPU wins
  const dp: number[][] = Array.from({ length: 5 }, () => new Array(5).fill(0));
  dp[0][0] = 1;
  let userTakesIt = 0;
  for (let played = 0; played < 7; played++) {
    for (let u = 0; u <= Math.min(3, played); u++) {
      const c = played - u;
      if (c < 0 || c > 3 || dp[u][c] === 0) continue;
      const p = gameWinProbability(userStrength, cpuStrength, USER_HOME_GAMES.has(played + 1));
      if (u + 1 === 4) userTakesIt += dp[u][c] * p;
      else dp[u + 1][c] += dp[u][c] * p;
      if (c + 1 < 4) dp[u][c + 1] += dp[u][c] * (1 - p);
    }
  }
  return userTakesIt;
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
