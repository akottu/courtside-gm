import { random } from "@/domain/rng";

/** Deficit: the short side's budget, $10–20 (seeded, so the server and replays agree). */
export function deficitBudget(): number {
  return 10 + Math.floor(random("deficit-budget") * 11);
}

/**
 * Rating handicap for Deficit, in rating points per dollar of budget gap.
 * The side with less money counts as this much weaker for every dollar it's
 * short, so the bigger the gap, the more the short side gains for a win (and
 * the less it loses), and the less the full side gains for beating it.
 * Simulated drafts between equal CPUs put each dollar at ~12–32 points for
 * sharp play (and near 0 for beginners, who waste the extra money anyway).
 */
export const DEFICIT_ELO_PER_DOLLAR = 20;
