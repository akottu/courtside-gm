/**
 * Each mode's standings, read from Supabase: the top GMs by rating (every
 * puzzle included), or by Gauntlet's longest streak and Playoff Run's titles
 * (the boards those two pay by). Shown by the modes list and the New game screen.
 */
import { gauntletStreakBoard, playoffRunBoard, type BoardGame } from "@/domain/progression/modeBoards";
import {
  activeSince,
  placeOnBoard,
  placesOnBoards,
  ratingBoard,
  RATING_BOARD_MIN_GAMES,
  type RatingStanding,
} from "@/domain/progression/ratingPay";
import { supabase } from "./supabase";

export interface ModeLeaderRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  wins: number;
  losses: number;
  net_wins: number;
  /** Gauntlet only: longest consecutive-win streak (its stats show it, then the Gauntlet rating). */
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
  const board = gauntletStreakBoard((games ?? []) as BoardGame[], new Date());
  // Ranked by best streak; each GM's Gauntlet rating is shown beside it.
  const { data: ratings } = board.length
    ? await supabase
        .from("ratings")
        .select("user_id, rating")
        .eq("format", "solo-gauntlet")
        .in(
          "user_id",
          board.map((r) => r.user_id),
        )
    : { data: [] };
  const ratingOf = new Map((ratings ?? []).map((r) => [r.user_id as string, Math.round(r.rating as number)]));
  const top = board.map((r) => ({
    user_id: r.user_id,
    wins: r.wins,
    losses: r.losses,
    net_wins: r.wins - r.losses,
    best_streak: r.rank[0],
    stats: [
      { text: `${r.rank[0]} 🔥`, empty: false, main: true },
      { text: ratingOf.has(r.user_id) ? String(ratingOf.get(r.user_id)) : "–", empty: !ratingOf.has(r.user_id) },
    ],
  }));
  return withProfiles(top);
}

/** Playoff Run's board: titles, then finals, semis and runs (the board that's paid hourly). Runs played only
 *  break ties, so they aren't shown. */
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
    stats: r.rank.slice(0, 3).map((n) => ({ text: String(n), empty: n === 0 })),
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

/** Where the player stands in a mode's rating, for when they aren't in its top five. */
export interface MyStanding {
  /** Null before their first rated game in the mode. */
  rating: number | null;
  /** Their place on the board, or null while they aren't on it. */
  place: number | null;
  /** Rated games still needed to get on the board. */
  gamesNeeded: number;
  /** No rated game in the board's window (they drop off until they play). */
  inactive: boolean;
}

/**
 * The player's own standing in a rated mode (The Cut is rated as "gauntlet").
 * Null for the boards that aren't ratings (Gauntlet's streak, Playoff Run's titles).
 */
export async function fetchMyStanding(modeId: string, userId: string): Promise<MyStanding | null> {
  if (!supabase || modeId === "gauntlet" || modeId === "playoff-run") return null;
  const format = modeId === "group-gauntlet" ? "gauntlet" : modeId;
  const { data: mine, error } = await supabase
    .from("ratings")
    .select("user_id, format, rating, wins, losses, updated_at")
    .eq("user_id", userId)
    .eq("format", format)
    .maybeSingle();
  if (error) return null;
  if (!mine) return { rating: null, place: null, gamesNeeded: RATING_BOARD_MIN_GAMES, inactive: false };
  const now = new Date();
  const { data: above } = await supabase
    .from("ratings")
    .select("user_id, format, rating, wins, losses, updated_at")
    .eq("format", format)
    .gte("rating", mine.rating as number)
    .gte("updated_at", activeSince(now).toISOString())
    .limit(2000);
  return {
    rating: mine.rating as number,
    ...placeOnBoard(mine as RatingStanding, (above ?? []) as RatingStanding[], now),
  };
}

/**
 * The player's place on every mode's rating board they're rated in, by
 * format (New game's "1953 (1st)"): their ratings, then everyone's active
 * ratings in those formats (the table is small), placed as the boards place
 * them (src/domain/progression/ratingPay placesOnBoards).
 */
export async function fetchMyPlaces(userId: string): Promise<Record<string, number | null>> {
  if (!supabase) return {};
  const cols = "user_id, format, rating, wins, losses, updated_at";
  const { data: mine, error } = await supabase.from("ratings").select(cols).eq("user_id", userId);
  if (error) throw new Error(error.message);
  if (!mine || mine.length === 0) return {};
  const now = new Date();
  const { data: all, error: allError } = await supabase
    .from("ratings")
    .select(cols)
    .in(
      "format",
      mine.map((r) => r.format as string),
    )
    .gte("updated_at", activeSince(now).toISOString())
    .limit(5000);
  if (allError) throw new Error(allError.message);
  return placesOnBoards(mine as RatingStanding[], (all ?? []) as RatingStanding[], now);
}
