/**
 * Perfect Team: a solo puzzle. No opponent and no bidding: every player in
 * the pool has a set price, you have $25, and you pick the five who make the
 * best team (chemistry counted, each seated in his best position). Then you
 * see how close you got to the best team the money could buy.
 */
import { chemistryBonuses, chemistryBoost, teammatePairs } from "@/domain/draft/chemistry";
import { teamStrength } from "@/domain/simulation/simulation";
import { STARTING_BUDGET, type Player, type Roster, type RosterEntry } from "@/domain/types";
import { lineup } from "./packageDeal";

export const PERFECT_BUDGET = STARTING_BUDGET;
export const PERFECT_ROSTER = 5;
/** The cheapest and dearest price in a pool. */
export const PERFECT_MIN_PRICE = 1;
export const PERFECT_MAX_PRICE = 12;

export interface PricedPlayer {
  player: Player;
  price: number;
}

/**
 * Prices from each player's rating within this pool: the best player costs
 * $12, the weakest $1, curved so the stars cost a lot more than the middle.
 * Five stars never fit in $25. When one player rated far below the rest makes
 * everyone else dear (so even the five cheapest don't fit), prices go by rank
 * instead, players with the same rating sharing a price.
 */
export function pricePool(pool: Player[]): PricedPlayer[] {
  const ratings = pool.map((p) => p.rating);
  const lo = Math.min(...ratings);
  const hi = Math.max(...ratings);
  const span = PERFECT_MAX_PRICE - PERFECT_MIN_PRICE;
  const price = (t: number) => PERFECT_MIN_PRICE + Math.round(span * Math.pow(t, 1.4));
  const sorted = (priced: PricedPlayer[]) =>
    priced.sort((a, b) => b.price - a.price || b.player.rating - a.player.rating);
  const byRating = sorted(
    pool.map((player) => ({ player, price: price(hi === lo ? 0.5 : (player.rating - lo) / (hi - lo)) })),
  );
  const cheapestFive = [...byRating].sort((a, b) => a.price - b.price).slice(0, PERFECT_ROSTER);
  if (costOf(cheapestFive) <= PERFECT_BUDGET) return byRating;
  // By rank: a player's place among the distinct ratings, weakest 0, best 1.
  const distinct = Array.from(new Set(ratings)).sort((a, b) => a - b);
  const top = Math.max(1, distinct.length - 1);
  return sorted(pool.map((player) => ({ player, price: price(distinct.indexOf(player.rating) / top) })));
}

/** These picks seated in their best positions, at their prices. */
export function perfectRoster(picks: PricedPlayer[]): Roster {
  const entries: RosterEntry[] = picks.map((p) => ({ player: p.player, paid: p.price, userBid: p.price, cpuBid: 0 }));
  return lineup(entries);
}

/** The team score these picks make: the same strength and chemistry a series uses. */
export function perfectScore(picks: PricedPlayer[], category: string): number {
  const roster = perfectRoster(picks);
  return teamStrength(roster) + chemistryBoost(roster, category);
}

/** A team's score taken apart, for showing where it came from. */
export interface PerfectBreakdown {
  roster: Roster;
  /** The average rating after out-of-position penalties. */
  strength: number;
  /** The chemistry added on top (the per-player bonuses averaged over the five). */
  chemistry: number;
  score: number;
  /** Each slot's chemistry bonus. */
  bonuses: number[];
  /** Each group of teammates, with the names and the bonus each one gets. */
  groups: { team: string; names: string[]; bonus: number }[];
}

export function perfectBreakdown(picks: PricedPlayer[], category: string): PerfectBreakdown {
  const roster = perfectRoster(picks);
  const strength = teamStrength(roster);
  const chemistry = chemistryBoost(roster, category);
  const bonuses = chemistryBonuses(roster, category);
  const groups = Array.from(teammatePairs(roster, category).values())
    .filter((g) => g.count >= 2 && g.slots.some((i) => bonuses[i] > 0))
    .map((g) => ({
      team: g.team,
      names: g.slots.map((i) => roster[i]?.player.name ?? ""),
      bonus: Math.max(...g.slots.map((i) => bonuses[i])),
    }));
  return { roster, strength, chemistry, score: strength + chemistry, bonuses, groups };
}

export const costOf = (picks: PricedPlayer[]) => picks.reduce((sum, p) => sum + p.price, 0);

/** Two scores this close are the same team score (floating-point sums). */
const SAME_SCORE = 1e-9;

/**
 * The best five the budget can buy, and their score: every combination, tried.
 * `ties` counts every five with that same top score: there can be more than one perfect team.
 */
export function bestTeam(
  priced: PricedPlayer[],
  category: string,
): { picks: PricedPlayer[]; score: number; ties: number } {
  let best: { picks: PricedPlayer[]; score: number; ties: number } = { picks: [], score: -Infinity, ties: 0 };
  const pick: PricedPlayer[] = [];
  const walk = (start: number, spent: number) => {
    if (pick.length === PERFECT_ROSTER) {
      const score = perfectScore(pick, category);
      if (score > best.score + SAME_SCORE) best = { picks: [...pick], score, ties: 1 };
      else if (score >= best.score - SAME_SCORE) best.ties++;
      return;
    }
    for (let i = start; i < priced.length; i++) {
      if (spent + priced[i].price > PERFECT_BUDGET) continue;
      pick.push(priced[i]);
      walk(i + 1, spent + priced[i].price);
      pick.pop();
    }
  };
  walk(0, 0);
  return best;
}

/** How close a team got to the best one: 100 is perfect. Scores run about 60 to 100, so it's the gap that counts. */
export function percentOfPerfect(score: number, best: number): number {
  if (best <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((score / best) * 1000) / 10));
}
