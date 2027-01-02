import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SAVED_GAME_MODES } from "@/domain/modes/modeRecord";
import { isValidPoolId } from "@/domain/players/pools";
import { currentModeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { poolOpensMode } from "@/domain/progression/modeUnlocks";
import { poolOpenToEveryone } from "@/domain/progression/openPools";
import { isUuid } from "@/domain/ids";
import { HttpError } from "./apiServer";
import { requireModeOpen } from "./modeUnlocks";
import { requirePoolOpen } from "./serverPoolCheck";
import { CPU_GAME, isCpuGame, modeIdOfSave } from "@/domain/modes/storedModes";

/** Standard games are saved as "cpu"; the alternative modes by their id. */
const CPU_MODES: ReadonlySet<string> = new Set([CPU_GAME, ...SAVED_GAME_MODES]);

/** How long after its day a Daily Mode game may still be saved (started before midnight, finished after). */
const MODE_WEEK_GRACE_MS = 12 * 3_600_000;

const SERIES_RESULT = /^[0-9]+-[0-9]+$/;
const MAX_TEXT = 20_000;

const isRating = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1000;
/** An optional column: absent or null as sent, otherwise it must pass `check` (400 if not). */
function optional<T>(raw: unknown, check: (v: unknown) => v is T): T | null | undefined {
  if (raw === undefined || raw === null) return raw as null | undefined;
  if (!check(raw)) throw new HttpError(400, "Bad game.");
  return raw;
}
const isText = (v: unknown): v is string => typeof v === "string" && v.length <= MAX_TEXT;

/**
 * The row a player's finished CPU game is saved as, from what the browser sent.
 * Only the columns a game result has: the owner is the caller, and the rating
 * columns (cpu_tier, cpu_rating, rating_change, rating_after) are the server's,
 * written when the rewards are claimed. Throws 400 on anything else.
 */
export function gameRow(userId: string, body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Bad game.");
  const b = body as Record<string, unknown>;
  const mode = b.mode === undefined ? CPU_GAME : b.mode;
  if (typeof mode !== "string" || !CPU_MODES.has(mode)) throw new HttpError(400, "Unknown mode.");
  if (typeof b.category !== "string" || !isValidPoolId(b.category)) throw new HttpError(400, "Unknown pool.");
  if (typeof b.series_result !== "string" || !SERIES_RESULT.test(b.series_result)) {
    throw new HttpError(400, "Bad series result.");
  }
  if (typeof b.user_won !== "boolean") throw new HttpError(400, "Bad result.");
  if (!Array.isArray(b.user_roster) || !Array.isArray(b.cpu_roster)) throw new HttpError(400, "Bad roster.");
  if (!isRating(b.user_avg_rating) || !isRating(b.cpu_avg_rating)) throw new HttpError(400, "Bad rating.");
  const draftHistory = b.draft_history ?? [];
  const seriesLog = b.series_log ?? [];
  if (!Array.isArray(draftHistory) || !Array.isArray(seriesLog)) throw new HttpError(400, "Bad game log.");

  const optionals = {
    user_final_rating: optional(b.user_final_rating, isRating),
    cpu_final_rating: optional(b.cpu_final_rating, isRating),
    start_budget: optional(
      b.start_budget,
      (v): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 1000,
    ),
    challenge_week: optional(b.challenge_week, isText),
    opponent_name: optional(b.opponent_name, isText),
    recap_text: optional(b.recap_text, isText),
    recap_source: optional(b.recap_source, (v): v is string => v === "ai" || v === "template"),
    // Only ever true, and only on a loss: a resigned game (null or left out: not resigned).
    resigned: optional(b.resigned, (v): v is true => v === true && b.user_won === false) ?? undefined,
  };

  return {
    user_id: userId,
    mode,
    category: b.category,
    user_roster: b.user_roster,
    cpu_roster: b.cpu_roster,
    user_avg_rating: b.user_avg_rating,
    cpu_avg_rating: b.cpu_avg_rating,
    series_result: b.series_result,
    user_won: b.user_won,
    draft_history: draftHistory,
    series_log: seriesLog,
    ...Object.fromEntries(Object.entries(optionals).filter(([, v]) => v !== undefined)),
  };
}

/** Right now and just before (a game started before midnight, finished after). */
const recently = (now: Date) => [now, new Date(now.getTime() - MODE_WEEK_GRACE_MS)];

/** Whether `mode` is open to everyone right now as the Daily Mode (or was, until just now). */
function modeWeekOpens(mode: string, now: Date): boolean {
  return recently(now).some((t) => currentModeWeekDay(t).mode === mode);
}

/**
 * Saves a finished game against the CPU for the caller. Refuses (403) a game in
 * a mode the player hasn't opened, as the mode's page does (ModeGate): unless it
 * is the Daily Mode, or a pool that always opens the mode (poolOpensMode).
 * Refuses (403) a game in a pool they don't own too, unless everyone plays that
 * pool today (the daily, the weekly challenge, the Daily Mode), someone
 * else's "beat my lineup" challenge it was played against is in it
 * (`lineup_challenge`, not stored), or it's a Standard game from a shared pool
 * link or a replay (`from_link`, not stored).
 */
export async function saveCpuGame(db: SupabaseClient, userId: string, body: unknown, now: Date): Promise<string> {
  const row = gameRow(userId, body);
  const mode = row.mode as string;
  const category = row.category as string;
  const unlockId = modeIdOfSave(mode);
  const opens = poolOpensMode(unlockId, category);
  if (!opens && !modeWeekOpens(unlockId, now)) {
    await requireModeOpen(db, userId, unlockId);
  }
  const week = (row.challenge_week as string | null | undefined) ?? null;
  // Standard from a shared pool link (a creator's list) or a replay: kept open on purpose (violations.md).
  const fromLink = isCpuGame(row) && (body as Record<string, unknown>).from_link === true;
  if (!opens && !fromLink && !recently(now).some((t) => poolOpenToEveryone(unlockId, category, week, t))) {
    // Played against someone else's "beat my lineup" challenge: the one it names, not just any in the pool.
    const named = (body as Record<string, unknown>).lineup_challenge;
    const lineupChallenge = isCpuGame(row) && typeof named === "string" && isUuid(named) ? named : null;
    await requirePoolOpen(db, userId, category, lineupChallenge);
  }
  const { data, error } = await db.from("games").insert(row).select("id").single();
  if (error || !data) throw new Error(`games: ${error?.message ?? "no row"}`);
  return data.id as string;
}
