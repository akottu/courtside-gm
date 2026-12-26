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

/** An amount as players see it: to the nearest whole point, a half rounding away from zero (1.5 is 2, −1.5 is −2). */
export function wholePoints(amount: number): number {
  // To a tenth first, so a sum like 1.4999999 that's really 1.5 rounds up.
  const tenths = Math.round(Math.abs(amount) * 10) / 10;
  return Math.sign(amount) * Math.round(tenths) || 0;
}

/** The net of a player's adjustments, as the row shows it: to the nearest whole point. */
export function netAdjustment(adjustments: Adjustment[]): number {
  return wholePoints(adjustments.reduce((sum, a) => sum + a.amount, 0));
}

/** A signed amount as the row writes it, to the nearest whole point: "+2", "−3", "0". */
export function signed(amount: number): string {
  const whole = wholePoints(amount);
  if (whole === 0) return "0";
  return `${whole > 0 ? "+" : "−"}${Math.abs(whole)}`;
}
