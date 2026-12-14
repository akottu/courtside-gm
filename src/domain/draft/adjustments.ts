/**
 * A player's adjustments as a row shows them: one net number, and on tap the list it adds up from (out of
 * position, chemistry, and whatever a mode adds, such as Franchise's coach). A new kind of bonus or penalty is
 * one more entry here; no screen needs another column.
 */
export interface Adjustment {
  /** What it's for, as the breakdown reads: "Out of position". */
  label: string;
  /** Points, + or -. */
  amount: number;
}

export const OUT_OF_POSITION = "Out of position";
export const CHEMISTRY = "Chemistry";
export const COACH = "Coach";

/**
 * The adjustments that apply to a player, in the order the breakdown lists them: his position penalty (a
 * positive number of points lost), his chemistry bonus, then any of the mode's own. Zeros are left out.
 */
export function playerAdjustments({
  penalty = 0,
  chemistry = 0,
  extra = [],
}: {
  penalty?: number;
  chemistry?: number;
  extra?: Adjustment[];
}): Adjustment[] {
  const list: Adjustment[] = [
    { label: OUT_OF_POSITION, amount: -penalty },
    { label: CHEMISTRY, amount: chemistry },
    ...extra,
  ];
  return list.filter((a) => a.amount !== 0);
}

/** The net of a player's adjustments, to a tenth. */
export function netAdjustment(adjustments: Adjustment[]): number {
  return Math.round(adjustments.reduce((sum, a) => sum + a.amount, 0) * 10) / 10;
}

/** A signed amount as the row writes it: "+2", "-3", "+1.5", "0". */
export function signed(amount: number): string {
  if (amount === 0) return "0";
  return `${amount > 0 ? "+" : "−"}${Math.abs(amount)}`;
}
