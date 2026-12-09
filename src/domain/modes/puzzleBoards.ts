/**
 * The daily puzzles' day boards: everyone's try at today's puzzle, ranked by
 * the puzzle's own result, then by how long the try took (from first opening
 * the day's puzzle to the saved try; the database times it, puzzle_starts),
 * then by who was first. The database ranks them (get_*_board in
 * db/schema/03-ratings.sql); this turns its rows into what the board shows.
 */
import { toParText } from "./beatTheNumber";

/** The four daily puzzles, by the format of the rating they move. */
export const DAY_BOARD_FORMATS = ["perfect-team", "higher-lower", "beat-the-number", "rescue-job"] as const;
export type DayBoardFormat = (typeof DAY_BOARD_FORMATS)[number];

export const isDayBoardFormat = (x: unknown): x is DayBoardFormat =>
  typeof x === "string" && (DAY_BOARD_FORMATS as readonly string[]).includes(x);

/** What each day board ranks by, in words, for its heading. */
export const DAY_BOARD_RULE: Record<DayBoardFormat, string> = {
  "perfect-team": "best team, then fastest",
  "higher-lower": "longest streak, then fastest",
  "beat-the-number": "furthest under par, then fastest",
  "rescue-job": "rescues by team score, then fastest",
};

/** A row as a day board function returns it (each puzzle fills its own columns). */
export interface DayBoardRaw {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  seconds: number | null;
  score?: number;
  streak?: number;
  cost?: number;
  par?: number;
  won?: boolean;
  series_result?: string;
  team_score?: number;
}

/** A row as the board shows it. */
export interface DayBoardRow {
  userId: string;
  name: string;
  avatarUrl: string | null;
  /** Place on the board; null for a try that didn't finish the job (a lost series, a sunk rescue). */
  place: number | null;
  /** The puzzle's result: "86.6", "12 in a row", "$31 · –7", "lost 2-4". */
  result: string;
  /** How long the try took ("1:05"), or null with no opening on record. */
  time: string | null;
}

/** "0:42", "12:05", "1:02:09"; null for no time (or a broken one). */
export function puzzleTime(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return null;
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** One row's result, and whether it counts for a place. */
function resultOf(format: DayBoardFormat, r: DayBoardRaw): { text: string; placed: boolean } {
  switch (format) {
    case "perfect-team":
      return { text: (r.score ?? 0).toFixed(1), placed: true };
    case "higher-lower":
      return { text: `${r.streak ?? 0} in a row`, placed: true };
    case "beat-the-number":
      return r.won
        ? { text: `$${r.cost} · ${toParText((r.cost ?? 0) - (r.par ?? 0))}`, placed: true }
        : { text: `lost ${r.series_result ?? ""}`.trim(), placed: false };
    case "rescue-job":
      return r.won
        ? { text: (r.team_score ?? 0).toFixed(1), placed: true }
        : { text: `sank ${r.series_result ?? ""}`.trim(), placed: false };
  }
}

/**
 * The board's rows, in the database's order: places count up through the
 * tries that finished the job; the rest (lost, sank) have none.
 */
export function dayBoardRows(format: DayBoardFormat, raw: readonly DayBoardRaw[]): DayBoardRow[] {
  let place = 0;
  return raw.map((r) => {
    const { text, placed } = resultOf(format, r);
    return {
      userId: r.user_id,
      name: r.display_name,
      avatarUrl: r.avatar_url,
      place: placed ? ++place : null,
      result: text,
      time: puzzleTime(r.seconds),
    };
  });
}
