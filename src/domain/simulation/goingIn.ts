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
  const gap =
    teamStrength(userRoster) +
    chemistryBoost(userRoster, category) -
    (teamStrength(cpuRoster) + chemistryBoost(cpuRoster, category));
  return luckWinProbability(gap, standardSpread(userRoster, cpuRoster));
}

/** Whether a result beat the odds: won with under UPSET_ODDS, or lost with over 1 - UPSET_ODDS. */
export function isUpset(odds: number, won: boolean): boolean {
  if (!Number.isFinite(odds)) return false;
  return won ? odds < UPSET_ODDS : odds > 1 - UPSET_ODDS;
}

/** The odds as a whole percent for the screen, kept off 0 and 100 (nothing was certain going in). */
export const oddsPercent = (odds: number): number => Math.min(99, Math.max(1, Math.round(odds * 100)));
