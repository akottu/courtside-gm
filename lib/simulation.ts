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
const SCORE_STRENGTH_FACTOR = 0.55;

export function teamStrength(roster: Roster): number {
  const ratings = roster.map((slot, i) => (slot ? effectiveRating(slot.player.rating, slot.player.positions, i) : 0));
  return ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
}

function projectedScore(strength: number): number {
  return SCORE_BASE + strength * SCORE_STRENGTH_FACTOR;
}

function randomSpread(game: number): number {
  // -11 to +11. Tight enough that a 5-point rating edge wins the series
  // ~70-80% of the time, loose enough that upsets still happen.
  return random(`sim:${game}`) * 22 - 11;
}

export function simulateGame(userStrength: number, cpuStrength: number, game: number): GameResult {
  const userHomeCourt = USER_HOME_GAMES.has(game);
  let userScore = Math.round(projectedScore(userStrength) + randomSpread(game) + (userHomeCourt ? HOME_COURT_BONUS : 0));
  let cpuScore = Math.round(projectedScore(cpuStrength) + randomSpread(game) + (!userHomeCourt ? HOME_COURT_BONUS : 0));
  if (userScore === cpuScore) {
    // No ties in basketball — coin flip breaks it.
    if (random(`sim:${game}`) < 0.5) userScore++;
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

export function simulateSeries(userRoster: Roster, cpuRoster: Roster, category?: string): SeriesResult {
  // Every series under the same seed gets the same game-by-game swings, so a
  // result depends only on the two lineups, never on what ran before it.
  restartStreams("sim:");
  const userStrength = teamStrength(userRoster) + chemistryBoost(userRoster, category);
  const cpuStrength = teamStrength(cpuRoster) + chemistryBoost(cpuRoster, category);

  const games: GameResult[] = [];
  let userWins = 0;
  let cpuWins = 0;
  let game = 1;

  while (userWins < 4 && cpuWins < 4 && game <= 7) {
    const result = simulateGame(userStrength, cpuStrength, game);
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
