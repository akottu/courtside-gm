/**
 * How a Franchise of the Month bot spends its money.
 *
 * Money left when the month ends only builds facilities, and those stop at the
 * Elite Campus ($40): every dollar past that is wasted. So a bot plans to
 * finish the month on $40 and treats the rest as money to spend:
 *
 * - It keeps back only what its coming daily money won't cover of that $40
 *   (nothing early in the month, all $40 on the last day).
 * - The more money it's sitting on past that and what its open spots will
 *   still cost ("flush": 0 to 1), the more it pays (up to about double a
 *   player's worth on top of its usual appetite), the more often it shops,
 *   and the more it goes for the biggest upgrade over the best bargain. A
 *   full roster keeps shopping for upgrades while it has money to spend.
 */
import { FACILITY_TIERS } from "./fullGm";
import { DAILY_MONEY } from "./franchise";

/** The money that builds the best facility (the Elite Campus): more is wasted. */
export const FACILITY_CAP = FACILITY_TIERS[FACILITY_TIERS.length - 1].min;
/** The share of the days left a bot is counted on to collect its daily money. */
export const BOT_SHOW_RATE = 0.9;
/** About what each open roster spot will still cost to fill. */
export const BOT_FILL_COST = 8;
/** Money past what it keeps back and needs for its open spots at which a bot is fully flush. */
export const BOT_FLUSH_AT = 100;
/** Bot passes a day (one every 20 minutes). */
export const BOT_PASSES_PER_DAY = 72;
/** The share of passes a fully flush bot shops in, on top of its pace. */
export const BOT_FLUSH_SHOP = 0.25;

export interface BotSpendInput {
  /** Money it has now. */
  money: number;
  /** Days until the month ends (fractions allowed). */
  daysLeft: number;
  /** Open roster spots (0 with all 13 signed). */
  openSpots: number;
  /** Signings it still needs: the open spots, plus one with no head coach yet. */
  toFill: number;
}

export interface BotSpendPlan {
  /** Money it keeps back now so the month ends on the Elite Campus. */
  reserve: number;
  /** Money it can spend now. */
  spendable: number;
  /** 0 to 1: how much spare money it's sitting on. */
  flush: number;
  /** The most it pays for one lot: enough left to fill every other open spot at $1. */
  mostForOne: number;
  /** The chance it shops in this pass. */
  shopChance: number;
}

export function botSpendPlan({ money, daysLeft, openSpots, toFill }: BotSpendInput): BotSpendPlan {
  const days = Math.max(0, daysLeft);
  const income = DAILY_MONEY * Math.floor(days * BOT_SHOW_RATE);
  const reserve = Math.max(0, FACILITY_CAP - income);
  const spendable = Math.max(0, money - reserve);
  const spare = spendable - toFill * BOT_FILL_COST;
  const flush = Math.min(1, Math.max(0, spare / BOT_FLUSH_AT));
  // Spread over the open spots (up to 2.5 shares of it, all of it when flush), never so much on
  // one that the others can't be filled at $1 each.
  const share = openSpots > 1 ? Math.floor((spendable / openSpots) * (2.5 + 7.5 * flush)) : spendable;
  const mostForOne = Math.max(0, Math.min(share, spendable - Math.max(0, openSpots - 1)));
  // About twice the signings a day it needs; a flush bot also shops for upgrades.
  const pace = toFill > 0 ? (2 * toFill) / Math.max(0.25, days) / BOT_PASSES_PER_DAY : 0;
  const shopChance = spendable > 0 ? Math.min(1, pace + BOT_FLUSH_SHOP * flush) : 0;
  return { reserve, spendable, flush, mostForOne, shopChance };
}

/**
 * How a bot ranks a lot it could claim: the power it adds per dollar when it's
 * saving, the power it adds outright when it's flush, and between the two in between.
 */
export function botLotScore(gain: number, price: number, flush: number): number {
  return gain / Math.pow(Math.max(1, price), 1 - Math.min(1, Math.max(0, flush)));
}
