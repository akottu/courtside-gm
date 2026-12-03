/**
 * Which of today's puzzles this browser has finished, and how it went, so the
 * home page can show it. Per viewer only (the boards live on the server).
 */
const KEY = (puzzle: string) => `cgm_puzzle_day_${puzzle}`;

/** What this browser recorded for `puzzle` on `day` ("7 in a row"), or null if not played. */
export function readPuzzleDay(puzzle: string, day: string): string | null {
  try {
    const v = localStorage.getItem(KEY(puzzle));
    if (!v) return null;
    const { d, result } = JSON.parse(v) as { d: string; result: string };
    return d === day ? result : null;
  } catch {
    return null;
  }
}

export function writePuzzleDay(puzzle: string, day: string, result: string) {
  try {
    localStorage.setItem(KEY(puzzle), JSON.stringify({ d: day, result }));
  } catch {
    // Storage blocked (private window): the home page just won't show it as done.
  }
}
