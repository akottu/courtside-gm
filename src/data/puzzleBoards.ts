/**
 * The daily puzzles' day boards and their times, straight to Supabase (no API
 * route, so nothing runs on Vercel): start_puzzle when a signed-in player opens
 * today's puzzle, and get_*_board for a day's board.
 */
import type { DayBoardFormat, DayBoardRaw, MyPuzzleDayRaw } from "@/domain/modes/puzzleBoards";
import { supabase } from "./supabase";

const BOARD_FN: Record<DayBoardFormat, string> = {
  "perfect-team": "get_perfect_team_board",
  "higher-lower": "get_higher_lower_board",
  "beat-the-number": "get_beat_number_board",
  "rescue-job": "get_rescue_job_board",
};

/** How many tries a day board loads. */
export const DAY_BOARD_LIMIT = 50;

/**
 * The signed-in player opened today's puzzle of `format`: the database keeps
 * the first opening (its own clock, today's Eastern day) to time the try.
 */
export async function startPuzzle(
  format: DayBoardFormat,
): Promise<{ ok: true; startedAt: number | null } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: "No database" };
  const { data, error } = await supabase.rpc("start_puzzle", { p_format: format });
  if (error) return { ok: false, error: error.message };
  // The first opening (null from the function before 2026-12-10, which returned nothing).
  const at = typeof data === "string" ? Date.parse(data) : NaN;
  return { ok: true, startedAt: Number.isFinite(at) ? at : null };
}

/** A day's board for `format`, ranked by the database (result, then time, then who was first). */
export async function fetchDayBoard(
  format: DayBoardFormat,
  day: string,
): Promise<{ ok: true; rows: DayBoardRaw[] } | { ok: false; error: string }> {
  if (!supabase) return { ok: true, rows: [] };
  const { data, error } = await supabase.rpc(BOARD_FN[format], { p_day: day, p_limit: DAY_BOARD_LIMIT });
  if (error) return { ok: false, error: error.message };
  return { ok: true, rows: (data ?? []) as DayBoardRaw[] };
}

/** The signed-in player's own tries at `day`'s puzzles (none for a visitor). */
export async function fetchMyPuzzleDay(
  day: string,
): Promise<{ ok: true; rows: MyPuzzleDayRaw[] } | { ok: false; error: string }> {
  if (!supabase) return { ok: true, rows: [] };
  const { data, error } = await supabase.rpc("get_my_puzzle_day", { p_day: day });
  if (error) return { ok: false, error: error.message };
  return { ok: true, rows: (data ?? []) as MyPuzzleDayRaw[] };
}
