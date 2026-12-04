/**
 * Luxury Tax: the standard 5-man draft with a soft cap. Each side has
 * LUX_SOFT_CAP to spend as usual, but may keep bidding up to LUX_HARD_CAP.
 * Every dollar past the soft cap costs team score, and the cost grows with
 * each dollar: LUX_TAX_BASE × (LUX_TAX_GROWTH^dollars over − 1). A few dollars
 * over for a star can be worth it; $20 over almost never is.
 *
 * The tax comes off the team score the series plays with (and the results
 * show), the same against the CPU, a friend or online.
 */
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import type { DraftState } from "@/domain/draft/draft";
import { STARTING_BUDGET, type Roster, type Side } from "@/domain/types";

/** What a side can spend before the tax starts. */
export const LUX_SOFT_CAP = STARTING_BUDGET;
/** The most a side can spend at all. */
export const LUX_HARD_CAP = 50;
/** The tax for the first dollars over, and how fast it grows per dollar. */
export const LUX_TAX_BASE = 0.25;
export const LUX_TAX_GROWTH = 1.2;

/** Dollars a roster has spent. */
export const spentOn = (roster: Roster): number => roster.reduce((sum, e) => sum + (e?.paid ?? 0), 0);

/** The team-score tax for having spent this much (one decimal). */
export function luxuryTax(spent: number): number {
  const over = Math.max(0, spent - LUX_SOFT_CAP);
  return Math.round(LUX_TAX_BASE * (LUX_TAX_GROWTH ** over - 1) * 10) / 10;
}

/** What the next dollar would add to the tax, from this much spent (one decimal). */
export const nextDollarTax = (spent: number): number => Math.round((luxuryTax(spent + 1) - luxuryTax(spent)) * 10) / 10;

/** Each side's tax in a draft, from what its roster cost. */
export function luxuryTaxes(state: Pick<DraftState, "userRoster" | "cpuRoster">): Record<Side, number> {
  return { user: luxuryTax(spentOn(state.userRoster)), cpu: luxuryTax(spentOn(state.cpuRoster)) };
}

/**
 * How far past the soft cap each CPU level will go for a player worth it.
 * Beginners overspend; sharp levels stay close to the cap, where the tax is
 * still small. From CPU-vs-CPU drafts (scripts/cpu/luxury-tax-tune.ts, Legend
 * against Legend reaching $5): reaching $4 past the cap won 57%, $8 48%, $12
 * 42%, $16 31% and $25 12%, so a few dollars over pays and much more doesn't.
 */
export const LUX_CPU_REACH: Record<CpuDifficulty, number> = {
  rookie: 16,
  pro: 12,
  starter: 9,
  "all-star": 7,
  superstar: 6,
  "hall-of-fame": 5,
  legend: 4,
  easy: 12,
  medium: 9,
  hard: 6,
};

/**
 * The draft as a CPU side sees its money: what's left under the soft cap
 * plus how far its level will reach past it (never more than it really has).
 * The CPU brain then bids as in any $25 draft.
 */
export function luxuryView(state: DraftState, side: Side, difficulty: CpuDifficulty): DraftState {
  const roster = side === "cpu" ? state.cpuRoster : state.userRoster;
  const real = side === "cpu" ? state.cpuBudget : state.userBudget;
  const seen = Math.max(0, Math.min(real, LUX_SOFT_CAP - spentOn(roster) + LUX_CPU_REACH[difficulty]));
  return side === "cpu" ? { ...state, cpuBudget: seen } : { ...state, userBudget: seen };
}
