// The ratchet (architecture-standards §10): each measure has a limit in measures.json that only moves the good way.
// A measure worse than its limit fails; one clearly better fails too, until the limit is moved up to it
// (`--write`), so an improvement can't quietly slip back later. Pure: numbers in, verdicts out.

/** A floor is a minimum (coverage, mutation score); a ceiling a maximum (duplication, oversized files). */
export type Direction = "floor" | "ceiling";

export interface Verdict extends Measure {
  limit: number;
  /** "ok": within the limit and not past it by a step; "worse": past the limit the bad way; "better": the limit must move. */
  status: "ok" | "worse" | "better";
  /** The limit `--write` would store: the current value, rounded the safe way. */
  next: number;
  /** No limit recorded yet: `--write` starts one at the current value. */
  isNew: boolean;
}

/** A count (clones, files over the size limit) or a percentage (coverage, mutation score). */
export type Unit = "count" | "percent";

/** One measured value, what kind of number it is and which way is better. */
export interface Measure {
  name: string;
  current: number;
  direction: Direction;
  unit: Unit;
  /** How far the same code can measure apart between two runs (0 unless said). Within it, a measure is neither
   *  worse nor better: coverage carries 0.1 of a point, since tests that draw players without a seed (violations.md,
   *  `getPool`) reach a few branches in one run and not the next. */
  noise?: number;
}

/** Counts move by 1; percentages by a tenth of a point, so noise in the last digit doesn't fail a run. */
export const stepOf = (unit: Unit): number => (unit === "count" ? 1 : 0.1);

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The limit to store for a value: a floor rounds down, a ceiling rounds up, to the step. */
export function limitFor(current: number, direction: Direction, step: number): number {
  if (step === 1) return current;
  // Percentages: one decimal, rounded the safe way (a floor can't be above the value, a ceiling below it).
  const scaled = current * 10;
  return round1((direction === "floor" ? Math.floor(scaled + 1e-9) : Math.ceil(scaled - 1e-9)) / 10);
}

/** How a measure stands against its limit; with no limit yet (a new measure), it starts at its current value. */
export function judge(measure: Measure, limit: number | undefined): Verdict {
  const step = stepOf(measure.unit);
  const next = limitFor(measure.current, measure.direction, step);
  // A count that isn't a number is a broken measurement, and never passes.
  if (!Number.isFinite(measure.current))
    return { ...measure, limit: limit ?? Number.NaN, status: "worse", next, isNew: false };
  if (limit === undefined) return { ...measure, limit: next, status: "better", next, isNew: true };
  const gain = measure.direction === "floor" ? measure.current - limit : limit - measure.current;
  const noise = measure.noise ?? 0;
  const status = gain < -noise - 1e-9 ? "worse" : gain >= step + noise - 1e-9 ? "better" : "ok";
  return { ...measure, limit, status, next, isNew: false };
}

/** One line for a verdict, saying what to do about it. */
export function describe(v: Verdict): string {
  const shown = (n: number) => (v.unit === "count" ? String(n) : `${n.toFixed(2)}%`);
  const word = v.direction === "floor" ? "floor" : "ceiling";
  if (v.isNew)
    return `${v.name}: ${shown(v.current)}, a new measure. Record it: npm run measures -- --write (${word} ${shown(v.next)}).`;
  if (v.status === "worse")
    return `${v.name}: ${shown(v.current)} is ${v.direction === "floor" ? "below" : "above"} its ${word} of ${shown(v.limit)}. Bring it back (measures may only get better).`;
  if (v.status === "better")
    return `${v.name}: ${shown(v.current)} beats its ${word} of ${shown(v.limit)}. Lock it in: npm run measures -- --write (sets it to ${shown(v.next)}).`;
  return `${v.name}: ${shown(v.current)} (${word} ${shown(v.limit)})`;
}

/**
 * The limits after `--write`: each measure that got better moves to its new value; every other keeps its old limit
 * (writing never lowers the bar); a new measure starts at its current value.
 */
export function ratchetLimits(verdicts: Verdict[]): Record<string, number> {
  // Only an improvement moves a limit: one that's worse, or within its limit (noise), keeps the one it had.
  return Object.fromEntries(verdicts.map((v) => [v.name, v.status === "better" ? v.next : v.limit]));
}
