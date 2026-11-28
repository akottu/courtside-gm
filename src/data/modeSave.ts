/**
 * Lightweight game-save helper for the new modes (Blacktop, Full GM, Gauntlet,
 * Playoff Run, Career, Mystery). These modes have different roster sizes and
 * series formats, so we store a simplified record rather than forcing
 * everything through the standard 5v5 buildGameRecord.
 *
 * The row still lands in public.games with mode = 'blacktop' | 'full-gm' etc.,
 * and counts toward coins, activity feed, draft tickers, and profiles.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { HistoryEntry } from "@/domain/draft/draft";
import { serializeDraftHistory, type SavedSeriesGame } from "./gameRecords";
import type { RosterEntry } from "@/domain/types";

export type GameMode =
  | "blacktop"
  | "full-gm"
  | "gauntlet"
  | "playoff-run"
  | "career"
  | "mystery"
  | "deficit"
  | "nomination"
  | "sunk-cost"
  | "xfactor"
  | "second-price"
  | "sealed-list"
  | "package-deal"
  | "falling-price"
  | "downhill";

/** Minimal roster slot that any mode can produce. */
export interface ModeRosterSlot {
  player_id: number;
  name: string;
  rating: number;
  position_assigned: string;
  bid_amount: number;
  effective_rating: number;
  team: string | null;
  number: number | null;
}

/** Convert a generic (RosterEntry | null)[] into SavedRosterSlot[] for the DB. */
export function serializeModeRoster(roster: (RosterEntry | null)[], positionLabels: string[]): ModeRosterSlot[] {
  return roster.flatMap((entry, i) =>
    entry
      ? [
          {
            player_id: entry.player.id,
            name: entry.player.name,
            rating: entry.player.rating,
            position_assigned: positionLabels[i] ?? `Slot ${i + 1}`,
            bid_amount: entry.paid,
            effective_rating: entry.player.rating, // modes compute their own effective rating
            team: entry.player.teams?.[0] ?? null,
            number: entry.player.number ?? null,
          },
        ]
      : [],
  );
}

/** A mode's games, saved in the same shape as the standard game's series log. */
export function seriesLogOf(series: {
  games: { game: number; userScore: number; cpuScore: number; userWin: boolean; userHomeCourt?: boolean }[];
}): SavedSeriesGame[] {
  return series.games.map((g) => ({
    game: g.game,
    user_score: g.userScore,
    cpu_score: g.cpuScore,
    user_win: g.userWin,
    user_home_court: g.userHomeCourt ?? false,
  }));
}

/** A mode's draft history, saved in the same shape as the standard game's. */
export function historyOf(history: HistoryEntry[]) {
  return serializeDraftHistory(history);
}

export interface ModeSaveParams {
  userId: string;
  mode: GameMode;
  category: string;
  userRoster: ModeRosterSlot[];
  cpuRoster: ModeRosterSlot[];
  userAvgRating: number;
  cpuAvgRating: number;
  seriesResult: string; // e.g. "2-1", "4-2", "3-0"
  userWon: boolean;
  draftHistory?: unknown[];
  seriesLog?: unknown[];
  /** Deficit: $25 plus the user's starting edge over the CPU ($15 when $10 short, $35 when $10 ahead). */
  startBudget?: number;
}

export type ModeSaveResult = { ok: true; id: string } | { ok: false; error: string };

export async function saveModeGame(client: SupabaseClient, params: ModeSaveParams): Promise<ModeSaveResult> {
  const row: Record<string, unknown> = {
    user_id: params.userId,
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

  let { data, error } = await client.from("games").insert(row).select("id").single();
  // Before db/schema/02-games.sql has run the column doesn't exist; save without it.
  if (error && "start_budget" in row && /start_budget/.test(error.message)) {
    delete row.start_budget;
    ({ data, error } = await client.from("games").insert(row).select("id").single());
  }

  if (error || !data) return { ok: false, error: error?.message ?? "No data returned" };
  return { ok: true, id: data.id };
}
