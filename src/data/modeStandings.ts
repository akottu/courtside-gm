/**
 * Each mode's standings, read from Supabase: the top GMs by rating, or by
 * Gauntlet's longest streak, Higher or Lower's best streak and Playoff Run's
 * titles. Shown by the modes list and the New game screen.
 */
import { gauntletStreakBoard, playoffRunBoard, type BoardGame } from "@/domain/progression/modeBoards";
import { activeSince, ratingBoard, type RatingStanding } from "@/domain/progression/ratingPay";
import { supabase } from "./supabase";

export interface ModeLeaderRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  wins: number;
  losses: number;
  net_wins: number;
  /** Gauntlet only: longest consecutive-win streak. */
  best_streak?: number;
  /** Modes with a column table (Playoff, Deficit): one cell per STAT_COLUMNS entry. */
  stats?: StatCell[];
}

export interface StatCell {
  text: string;
  /** Dimmed when the GM has nothing here yet. */
  empty: boolean;
  /** The column the board is ranked by (amber); the first column unless set. */
  main?: boolean;
}

/**
 * Top GMs for one mode: by rating (every 1v1 mode and The Cut), except
 * Gauntlet (longest streak) and Playoff Run (deepest runs).
 */
export async function fetchModeLeaderboard(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  if (modeId === "gauntlet") return fetchGauntletStreaks();
  if (modeId === "higher-lower") return fetchHigherLowerStreaks();
  // Playoff: titles, then finals, semis and runs as tiebreakers
  if (modeId === "playoff-run") return fetchPlayoffStandings();
  // The Cut is rated as "gauntlet" (group_matches.mode); the rest by their own id.
  return fetchRatingStandings(modeId === "group-gauntlet" ? "gauntlet" : modeId);
}

/** Gauntlet's board: longest run of straight wins (the board that's paid hourly). */
async function fetchGauntletStreaks(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const { data: games, error } = await supabase
    .from("games")
    .select("user_id, user_won, series_result, played_at")
    .eq("mode", "gauntlet")
    .limit(20000);
  if (error) console.error("Gauntlet standings:", error.message);
  const top = gauntletStreakBoard((games ?? []) as BoardGame[], new Date()).map((r) => ({
    user_id: r.user_id,
    wins: r.wins,
    losses: r.losses,
    net_wins: r.wins - r.losses,
    best_streak: r.rank[0],
  }));
  return withProfiles(top);
}

/** Higher or Lower's board: each GM's best streak. */
async function fetchHigherLowerStreaks(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("higher_lower_runs")
    .select("user_id, streak")
    .order("streak", { ascending: false })
    .limit(500);
  if (error) console.error("Higher or Lower standings:", error.message);
  const best = new Map<string, number>();
  for (const r of data ?? []) if (!best.has(r.user_id as string)) best.set(r.user_id as string, r.streak as number);
  const top = Array.from(best.entries())
    .slice(0, 10)
    .map(([user_id, streak]) => ({ user_id, wins: 0, losses: 0, net_wins: 0, best_streak: streak }));
  return withProfiles(top);
}

/** Playoff Run's board: titles, then finals, semis and runs (the board that's paid hourly). */
async function fetchPlayoffStandings(): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const { data: games, error } = await supabase
    .from("games")
    .select("user_id, user_won, series_result, played_at")
    .eq("mode", "playoff-run")
    .limit(20000);
  if (error) console.error("Playoff standings:", error.message);
  const top = playoffRunBoard((games ?? []) as BoardGame[], new Date()).map((r) => ({
    user_id: r.user_id,
    wins: r.wins,
    losses: r.losses,
    net_wins: r.wins - r.losses,
    stats: r.rank.map((n) => ({ text: String(n), empty: n === 0 })),
  }));
  return withProfiles(top);
}

/** A mode's top GMs by rating (at least one rated game in it). */
async function fetchRatingStandings(format: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  const now = new Date();
  const { data, error } = await supabase
    .from("ratings")
    .select("user_id, format, rating, wins, losses, updated_at")
    .eq("format", format)
    .gte("updated_at", activeSince(now).toISOString())
    .order("rating", { ascending: false })
    .limit(200);
  if (error) console.error(`${format} ratings:`, error.message);
  // The same board that's paid every hour (src/domain/progression/ratingPay).
  const top = ratingBoard((data ?? []) as RatingStanding[], format, now).map((r) => ({
    user_id: r.user_id,
    wins: r.wins,
    losses: r.losses,
    net_wins: r.wins - r.losses,
    stats: [{ text: String(Math.round(r.rating)), empty: false }],
  }));
  return withProfiles(top);
}

/** Attach display names and avatars. */
async function withProfiles<T extends { user_id: string }>(
  rows: T[],
): Promise<(T & { display_name: string; avatar_url: string | null })[]> {
  if (!supabase || rows.length === 0) return [];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in(
      "id",
      rows.map((t) => t.user_id),
    );
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  return rows.map((t) => ({
    ...t,
    display_name: (byId.get(t.user_id)?.display_name as string) ?? "GM",
    avatar_url: (byId.get(t.user_id)?.avatar_url as string | null) ?? null,
  }));
}
