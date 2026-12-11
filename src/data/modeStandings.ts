/**
 * Each mode's standings, read from Supabase: the top GMs by rating (every
 * puzzle included), or by Gauntlet's longest streak and Playoff Run's titles
 * (the boards those two pay by). Shown by the modes list and the New game screen.
 */
import {
  bestStreak,
  gauntletStreakBoard,
  placeOn,
  PLAYOFF_RUN_FORMAT,
  playoffRunBoard,
  SOLO_GAUNTLET_FORMAT,
  titlesWon,
  topOf,
  type BoardGame,
  type BoardPlace,
  type RatingOf,
} from "@/domain/progression/modeBoards";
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
 * Gauntlet (longest streak, then rating) and Playoff Run (titles, then rating).
 */
export async function fetchModeLeaderboard(modeId: string): Promise<ModeLeaderRow[]> {
  if (!supabase) return [];
  if (modeId === "gauntlet") return fetchGauntletStreaks();
  // Playoff Run: titles, then rating
  if (modeId === "playoff-run") return fetchPlayoffStandings();
  // The Cut is rated as "gauntlet" (group_matches.mode); the rest by their own id.
  return fetchRatingStandings(modeId === "group-gauntlet" ? "gauntlet" : modeId);
}

/** Everyone's rating in a format, as a lookup (0 for none): Gauntlet and Playoff Run rank by it second. */
async function ratingsIn(format: string): Promise<RatingOf> {
  if (!supabase) return () => 0;
  const { data, error } = await supabase.from("ratings").select("user_id, rating").eq("format", format).limit(5000);
  if (error) console.error(`${format} ratings:`, error.message);
  const by = new Map((data ?? []).map((r) => [r.user_id as string, r.rating as number]));
  return (userId) => by.get(userId) ?? 0;
}

/** One run mode's games, for its board. */
async function runGames(mode: string): Promise<BoardGame[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("games")
    .select("user_id, user_won, series_result, played_at")
    .eq("mode", mode)
    .limit(20000);
  if (error) console.error(`${mode} games:`, error.message);
  return (data ?? []) as BoardGame[];
}

/** Gauntlet's board: longest run of straight wins, then Gauntlet rating (the board that's paid hourly). */
async function fetchGauntletStreaks(): Promise<ModeLeaderRow[]> {
  const [games, ratingOf] = await Promise.all([runGames("gauntlet"), ratingsIn(SOLO_GAUNTLET_FORMAT)]);
  const top = topOf(gauntletStreakBoard(games, new Date(), ratingOf)).map((r) => ({
    user_id: r.user_id,
    wins: r.wins,
    losses: r.losses,
    net_wins: r.wins - r.losses,
    best_streak: r.rank[0],
    stats: [
      { text: `${r.rank[0]} 🔥`, empty: false, main: true },
      { text: r.rank[1] ? String(r.rank[1]) : "–", empty: !r.rank[1] },
    ],
  }));
  return withProfiles(top);
}

/** Playoff Run's board: titles, then Playoff Run rating (the board that's paid hourly). */
async function fetchPlayoffStandings(): Promise<ModeLeaderRow[]> {
  const [games, ratingOf] = await Promise.all([runGames("playoff-run"), ratingsIn(PLAYOFF_RUN_FORMAT)]);
  const top = topOf(playoffRunBoard(games, new Date(), ratingOf)).map((r) => ({
    user_id: r.user_id,
    wins: r.wins,
    losses: r.losses,
    net_wins: r.wins - r.losses,
    stats: [
      { text: String(r.rank[0]), empty: r.rank[0] === 0, main: true },
      { text: r.rank[1] ? String(r.rank[1]) : "–", empty: !r.rank[1] },
    ],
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
 * The player's place on every mode's board they're rated in, by rating format
 * (New game's "1953 (1st)"), placed as each mode's standings place them: by
 * rating (src/domain/progression/ratingPay placesOnBoards), or for Gauntlet and
 * Playoff Run by streak or titles first (src/domain/progression/modeBoards).
 */
export async function fetchMyPlaces(userId: string): Promise<Record<string, BoardPlace>> {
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
  const places: Record<string, BoardPlace> = Object.fromEntries(
    Object.entries(placesOnBoards(mine as RatingStanding[], (all ?? []) as RatingStanding[], now)).map(([f, p]) => [
      f,
      { place: p },
    ]),
  );
  // The run boards rank by streak and titles first, so their places come from those boards.
  const rated = new Set(mine.map((r) => r.format as string));
  const runs = [
    { format: SOLO_GAUNTLET_FORMAT, mode: "gauntlet", board: gauntletStreakBoard, own: bestStreak, icon: "🔥" },
    { format: PLAYOFF_RUN_FORMAT, mode: "playoff-run", board: playoffRunBoard, own: titlesWon, icon: "🏆" },
  ].filter((b) => rated.has(b.format));
  await Promise.all(
    runs.map(async (b) => {
      const [games, ratingOf] = await Promise.all([runGames(b.mode), ratingsIn(b.format)]);
      const rows = b.board(games, now, ratingOf);
      // Their streak or titles, even while they aren't on the board yet (too few games, none lately).
      const first = b.own(games.filter((g) => g.user_id === userId));
      places[b.format] = { place: placeOn(rows, userId), lead: `${b.icon} ${first}` };
    }),
  );
  return places;
}
