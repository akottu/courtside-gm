/**
 * Lightweight game-save helper for the new modes (Blacktop, Full GM, Gauntlet,
 * Playoff Run, Mystery). These modes have different roster sizes and
 * series formats, so we store a simplified record rather than forcing
 * everything through the standard 5v5 buildGameRecord.
 *
 * The row still lands in public.games with mode = 'blacktop' | 'full-gm' etc.,
 * and counts toward coins, activity feed, draft tickers, and profiles. The
 * server saves it (src/app/api/games), refusing a mode the player hasn't opened.
 */
import { postAsUser } from "./getAccessToken";
import type { GameMode, ModeRosterSlot } from "@/domain/modes/modeRecord";

export interface ModeSaveParams {
  /** The mode ("cpu" for a Standard game, as a resigned one is saved here). */
  mode: GameMode | "cpu";
  category: string;
  userRoster: ModeRosterSlot[];
  cpuRoster: ModeRosterSlot[];
  userAvgRating: number;
  cpuAvgRating: number;
  seriesResult: string; // e.g. "2-1", "4-2", "3-0"
  userWon: boolean;
  draftHistory?: unknown[];
  seriesLog?: unknown[];
  /** A Weekly Challenge's week (a resigned challenge game still uses up the week's try). */
  challengeWeek?: string | null;
  /** Resigned during the draft (src/domain/modes/resign): a loss that pays no coins. */
  resigned?: boolean;
  /** A Standard game from a shared pool link or a replay (its pool may be one the player doesn't own). */
  fromLink?: boolean;
  /** A Standard game against someone else's "beat my lineup" challenge: its id (it opens that pool). */
  lineupChallenge?: string | null;
  /** Deficit: $25 plus the user's starting edge over the CPU ($15 when $10 short, $35 when $10 ahead). */
  startBudget?: number;
}

export type ModeSaveResult = { ok: true; id: string } | { ok: false; error: string };

export async function saveModeGame(params: ModeSaveParams): Promise<ModeSaveResult> {
  const row: Record<string, unknown> = {
    mode: params.mode,
    category: params.category,
    user_roster: params.userRoster,
    cpu_roster: params.cpuRoster,
    user_avg_rating: Number(params.userAvgRating.toFixed(2)),
    cpu_avg_rating: Number(params.cpuAvgRating.toFixed(2)),
    series_result: params.seriesResult,
    user_won: params.userWon,
    draft_history: params.draftHistory ?? [],
    series_log: params.seriesLog ?? [],
    recap_text: null,
    recap_source: null,
  };
  if (params.startBudget !== undefined) row.start_budget = params.startBudget;
  if (params.challengeWeek) row.challenge_week = params.challengeWeek;
  if (params.resigned) row.resigned = true;
  if (params.fromLink) row.from_link = true;
  if (params.lineupChallenge) row.lineup_challenge = params.lineupChallenge;
  const res = await postAsUser<{ id: string }>("/api/games", row);
  return res.ok ? { ok: true, id: res.id } : { ok: false, error: res.error };
}
