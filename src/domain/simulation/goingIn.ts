/**
 * A finished series' odds going in, for the results screen: the chance the user had of taking it with these two
 * rosters, before a game was played, and whether the result beat those odds (an upset).
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
import type { Roster } from "@/domain/types";
import { luckWinProbability, standardSpread } from "./luck";
import { teamStrength } from "./simulation";

/** A side that had less than this chance and won it (or more than 1 minus it and lost) is an upset. */
export const UPSET_ODDS = 0.35;

/**
 * The user's chance of winning a best-of-7 with these rosters, as simulateSeries plays it: each side's power with
 * its chemistry, and this set of players' luck (luckyStrengths stretches the gap until the series odds are exactly
 * luckWinProbability's).
 */
export function seriesOddsGoingIn(userRoster: Roster, cpuRoster: Roster, category?: string): number {
  return oddsFromPowers(
    teamStrength(userRoster) + chemistryBoost(userRoster, category),
    teamStrength(cpuRoster) + chemistryBoost(cpuRoster, category),
    userRoster,
    cpuRoster,
  );
}

/**
 * The same chance from each side's power as a mode plays it (chemistry and the mode's own adjustments already in,
 * as simulateSeries's `adjust` adds them): a best-of-7 with these rosters' luck.
 */
export function oddsFromPowers(userPower: number, cpuPower: number, userRoster: Roster, cpuRoster: Roster): number {
  return luckWinProbability(userPower - cpuPower, standardSpread(userRoster, cpuRoster));
}

/**
 * Saved games (games.mode) that aren't one best-of-7 played by simulateSeries, so a series' odds would say the wrong
 * thing: one game to 21 (Blacktop), Full GM's and X-Factor's own games, Cinderella's single game, the Gauntlet
 * (power alone), runs saved as a whole (Survivor, Playoff Run, the group Gauntlet, Story Mode's season) and the group
 * modes. Their results show no odds. (A live run's page shows each round's own series, so it gets odds.)
 */
export const NO_SERIES_ODDS_MODES: readonly string[] = [
  "blacktop",
  "full-gm",
  "xfactor",
  "cinderella",
  "gauntlet",
  "survivor",
  "playoff-run",
  "group-gauntlet",
  "career",
  "group",
  "sealed-list",
  "read-the-room",
  "tag-team",
];

/** Whether a saved game's mode (games.mode, null for Standard) was a best-of-7 that odds describe. */
export const hasSeriesOdds = (mode: string | null | undefined): boolean => !NO_SERIES_ODDS_MODES.includes(mode ?? "");

/** Whether a result beat the odds: won with under UPSET_ODDS, or lost with over 1 - UPSET_ODDS. */
export function isUpset(odds: number, won: boolean): boolean {
  if (!Number.isFinite(odds)) return false;
  return won ? odds < UPSET_ODDS : odds > 1 - UPSET_ODDS;
}

/** The odds as a whole percent for the screen, kept off 0 and 100 (nothing was certain going in). */
export const oddsPercent = (odds: number): number => Math.min(99, Math.max(1, Math.round(odds * 100)));
