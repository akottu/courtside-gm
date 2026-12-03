/**
 * Perfect Team: a solo puzzle. No opponent and no bidding: every player in
 * the pool has a set price, you have $25, and you pick the five who make the
 * best team (chemistry counted, each seated in his best position). Then you
 * see how close you got to the best team the money could buy.
 */
import { chemistryBoost } from "@/domain/draft/chemistry";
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
 * Five stars never fit in $25, five of the cheapest always do.
 */
export function pricePool(pool: Player[]): PricedPlayer[] {
  const ratings = pool.map((p) => p.rating);
  const lo = Math.min(...ratings);
  const hi = Math.max(...ratings);
  const span = PERFECT_MAX_PRICE - PERFECT_MIN_PRICE;
  return pool
    .map((player) => {
      const t = hi === lo ? 0.5 : (player.rating - lo) / (hi - lo);
      return { player, price: PERFECT_MIN_PRICE + Math.round(span * Math.pow(t, 1.4)) };
    })
    .sort((a, b) => b.price - a.price || b.player.rating - a.player.rating);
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

export const costOf = (picks: PricedPlayer[]) => picks.reduce((sum, p) => sum + p.price, 0);

/** The best five the budget can buy, and their score: every combination, tried. */
export function bestTeam(priced: PricedPlayer[], category: string): { picks: PricedPlayer[]; score: number } {
  let best: { picks: PricedPlayer[]; score: number } = { picks: [], score: -Infinity };
  const pick: PricedPlayer[] = [];
  const walk = (start: number, spent: number) => {
    if (pick.length === PERFECT_ROSTER) {
      const score = perfectScore(pick, category);
      if (score > best.score) best = { picks: [...pick], score };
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
