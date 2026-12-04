/**
 * Ids for the solo puzzles that come as a daily one plus practice ones (Beat
 * the Number, Rescue Job): a day's puzzle is `d~2026-12-03`, the same for
 * everyone; a practice one is `x~<8 letters/digits>`, a fresh one.
 */

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PRACTICE = /^[a-z0-9]{6,16}$/;

/** A day's puzzle. */
export const dailyPuzzleId = (day: string) => `d~${day}`;

/** A fresh practice puzzle's id, from a random number the caller supplies. */
export const practicePuzzleId = (r: number) =>
  `x~${Math.floor(r * 36 ** 8)
    .toString(36)
    .padStart(8, "0")}`;

/** Whether an id is a puzzle: today's or an earlier day's (never a future one), or a practice one. */
export function isPuzzleId(id: string, today: string): boolean {
  const [kind, tail, extra] = id.split("~");
  if (extra !== undefined || !tail) return false;
  if (kind === "d") return DATE.test(tail) && tail <= today;
  return kind === "x" && PRACTICE.test(tail);
}

/** Whether a puzzle id is a day's puzzle. */
export const isDailyPuzzleId = (id: string) => id.startsWith("d~");
