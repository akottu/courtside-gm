import type { XEvent } from "@/domain/modes/xfactor";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { effectiveRating } from "@/domain/draft/positionPenalty";
import type { Roster } from "@/domain/types";
import { random, restartStreams } from "@/domain/rng";
import { luckWinProbability, standardSpread } from "./luck";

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
  /** X-Factor: the traits that fired in each game, from the user's side. */
  xfactor?: XEvent[][];
}

export const HOME_COURT_BONUS = 2;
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

export function simulateGame(
  userStrength: number,
  cpuStrength: number,
  game: number,
  prefix = "sim",
  noiseScale = 1,
): GameResult {
  const userHomeCourt = USER_HOME_GAMES.has(game);
  // Each team gets independent, normally distributed variance: most nights
  // near the projection, the occasional big one either way.
  const userVariance = scoreNoise(`${prefix}:user:${game}`) * noiseScale;
  const cpuVariance = scoreNoise(`${prefix}:cpu:${game}`) * noiseScale;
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

// Each team's score varies around its projection by a normal distribution
// with this standard deviation (points). History: uniform ±11 let clearly
// better teams lose too often (+5 won 81% of series, +9 93%); uniform ±7
// fixed the odds but made every swing inside the range equally likely.
// Normal σ = 4.5 keeps those odds (+1 → 63%, +3 → 79%, +5 → 90%,
// +9 → 99%) with a natural shape: most games close to form, a rare blowout
// or upset. Shared by every mode (Full GM uses scoreNoise; Blacktop goes
// through seriesWinProbability).
export const SCORE_SD = 4.5;

/**
 * One team's score swing for one game: normal(0, SCORE_SD) by Box–Muller
 * from two draws of the stream, capped at ±3.5σ so a freak draw can't
 * produce a silly score.
 */
export function scoreNoise(stream: string): number {
  const u1 = 1 - random(stream); // (0, 1], so the log is finite
  const u2 = random(stream);
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(-3.5, Math.min(3.5, z)) * SCORE_SD;
}

// Standard normal CDF (Abramowitz–Stegun 7.1.26 erf, error < 1.5e-7).
function normalCdf(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return x >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

/** Chance the user wins one standard game (ignores the rare rounding tie). */
function gameWinProbability(userStrength: number, cpuStrength: number, userHome: boolean): number {
  const edge = (userStrength - cpuStrength) * SCORE_STRENGTH_FACTOR + (userHome ? HOME_COURT_BONUS : -HOME_COURT_BONUS);
  // The margin's noise is the difference of two team noises: normal(0, σ√2).
  return normalCdf(edge / (SCORE_SD * Math.SQRT2));
}

/** A series is best of seven: the first to four wins takes it. */
export const SERIES_GAMES = 7;
export const WINS_TO_TAKE_SERIES = 4;

/**
 * Exact chance the user wins a best-of-7 series under simulateSeries, with
 * the 2-2-1-1-1 home-court pattern. Single-game modes use this as their win
 * probability so one game is exactly as decisive as a full series.
 */
export function seriesWinProbability(userStrength: number, cpuStrength: number): number {
  // dp[u][c] = chance of reaching u user wins and c CPU wins
  const dp: number[][] = Array.from({ length: WINS_TO_TAKE_SERIES + 1 }, () =>
    new Array(WINS_TO_TAKE_SERIES + 1).fill(0),
  );
  dp[0][0] = 1;
  let userTakesIt = 0;
  for (let played = 0; played < SERIES_GAMES; played++) {
    for (let u = 0; u <= Math.min(WINS_TO_TAKE_SERIES - 1, played); u++) {
      const c = played - u;
      if (c < 0 || c > WINS_TO_TAKE_SERIES - 1 || dp[u][c] === 0) continue;
      const p = gameWinProbability(userStrength, cpuStrength, USER_HOME_GAMES.has(played + 1));
      if (u + 1 === WINS_TO_TAKE_SERIES) userTakesIt += dp[u][c] * p;
      else dp[u + 1][c] += dp[u][c] * p;
      if (c + 1 < WINS_TO_TAKE_SERIES) dp[u][c + 1] += dp[u][c] * (1 - p);
    }
  }
  return userTakesIt;
}

/** How far past the stretched gap luckyStrengths looks, enough to cancel home court (about 0.4). */
const HOME_COURT_REACH = 2;

/**
 * The strengths a series is actually played at, so the better team's chance
 * comes out as src/domain/simulation/luck says for this set of players: the gap between the
 * two is stretched (or shrunk) around their midpoint until the best-of-7
 * odds match. Scores stay centred on the real strengths, so a lopsided
 * matchup reads as a lopsided box score.
 *
 * The played gap may cross zero: the user has home court in games 1, 2, 5
 * and 7 (worth about 0.4 of strength), so equal teams play with the user a
 * little weaker, which makes the series even, as the curve says.
 */
export function luckyStrengths(userStrength: number, cpuStrength: number, spread: number): [number, number] {
  const gap = userStrength - cpuStrength;
  const target = luckWinProbability(gap, spread);
  const mid = (userStrength + cpuStrength) / 2;
  const odds = (played: number) => seriesWinProbability(mid + played / 2, mid - played / 2);
  // Odds rise with the played gap, so search for the gap that hits the target:
  // up to 40 times the real gap, plus room to cancel home court either way.
  const reach = 40 * Math.abs(gap) + HOME_COURT_REACH;
  let lo = -reach;
  let hi = reach;
  for (let i = 0; i < 50; i++) {
    const played = (lo + hi) / 2;
    if (odds(played) < target) lo = played;
    else hi = played;
  }
  const played = (lo + hi) / 2;
  return [mid + played / 2, mid - played / 2];
}

/** The chance the user wins a series between these strengths, with this set's luck. */
export function luckySeriesOdds(userStrength: number, cpuStrength: number, spread: number): number {
  const [u, c] = luckyStrengths(userStrength, cpuStrength, spread);
  return seriesWinProbability(u, c);
}

/**
 * @param streamPrefix — unique per series in a bracket so each matchup gets
 *   its own random draws. Default "sim" for 1v1 games (where restartStreams
 *   still resets for determinism).
 */
/**
 * The Gauntlet plays with less night-to-night swing, so the better-drafted team
 * wins far more often (+2 → ~82% of series, +4 → ~96%) while an upset is
 * still possible. Everything else uses the full swing.
 */
export const GAUNTLET_NOISE_SCALE = 0.6;

export function simulateSeries(
  userRoster: Roster,
  cpuRoster: Roster,
  category?: string,
  streamPrefix?: string,
  opts: {
    noiseScale?: number;
    /** Added to each side's team score before the series (Luxury Tax takes its tax off here). */
    adjust?: { user: number; cpu: number };
    /** Wins that take it: 4 (best of 7, the default), or 1 for a single game (Cinderella). */
    winsNeeded?: number;
  } = {},
): SeriesResult {
  const prefix = streamPrefix ?? "sim";
  if (!streamPrefix) {
    // 1v1 game: restart streams for determinism (same seed → same result).
    // In a bracket, each series passes a unique prefix so we DON'T restart.
    restartStreams("sim:");
  }
  const [userStrength, cpuStrength] = luckyStrengths(
    teamStrength(userRoster) + chemistryBoost(userRoster, category) + (opts.adjust?.user ?? 0),
    teamStrength(cpuRoster) + chemistryBoost(cpuRoster, category) + (opts.adjust?.cpu ?? 0),
    standardSpread(userRoster, cpuRoster),
  );

  const games: GameResult[] = [];
  let userWins = 0;
  let cpuWins = 0;
  let game = 1;

  const toWin = opts.winsNeeded ?? WINS_TO_TAKE_SERIES;
  while (userWins < toWin && cpuWins < toWin && game <= SERIES_GAMES) {
    const result = simulateGame(userStrength, cpuStrength, game, prefix, opts.noiseScale ?? 1);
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

/**
 * A series decided by team score alone (the Gauntlet: no upsets, so a perfect
 * run can't be ended by luck). The higher team score (to a tenth, as shown)
 * takes it; equal scores go to more chemistry, then to the user. The games
 * are still played out for their scores, but the side the scores decided
 * against never reaches four wins.
 */
export function simulateScoredSeries(
  userRoster: Roster,
  cpuRoster: Roster,
  category: string | undefined,
  streamPrefix: string,
): SeriesResult {
  const userChem = chemistryBoost(userRoster, category);
  const cpuChem = chemistryBoost(cpuRoster, category);
  const userStrength = teamStrength(userRoster) + userChem;
  const cpuStrength = teamStrength(cpuRoster) + cpuChem;
  const tenths = (x: number) => Math.round(x * 10);
  const userTakesIt =
    tenths(userStrength) !== tenths(cpuStrength)
      ? tenths(userStrength) > tenths(cpuStrength)
      : tenths(userChem) !== tenths(cpuChem)
        ? tenths(userChem) > tenths(cpuChem)
        : true;

  const games: GameResult[] = [];
  let userWins = 0;
  let cpuWins = 0;
  for (let game = 1; userWins < WINS_TO_TAKE_SERIES && cpuWins < WINS_TO_TAKE_SERIES; game++) {
    let g = simulateGame(userStrength, cpuStrength, game, streamPrefix, GAUNTLET_NOISE_SCALE);
    const loserWouldTakeIt = userTakesIt
      ? !g.userWin && cpuWins === WINS_TO_TAKE_SERIES - 1
      : g.userWin && userWins === WINS_TO_TAKE_SERIES - 1;
    if (loserWouldTakeIt) g = { ...g, userScore: g.cpuScore, cpuScore: g.userScore, userWin: !g.userWin };
    games.push(g);
    if (g.userWin) userWins++;
    else cpuWins++;
  }
  return { games, userWins, cpuWins, winner: userWins > cpuWins ? "user" : "cpu" };
}
