import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanFillerName, isFiller, trimFillers } from "@/domain/pvp/fillers";
import { chemistryBoost } from "@/domain/draft/chemistry";
import type { HistoryEntry } from "@/domain/draft/draft";
import { effectiveRating } from "@/domain/draft/positionPenalty";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { teamStrength } from "@/domain/simulation/simulation";
import { ROSTER_POSITIONS } from "@/domain/types";
import type { RecapSource } from "@/hooks/useSeriesRecap";
import type { CategoryId, Roster } from "@/domain/types";

// The jsonb shapes stored in public.games. These are snake_case to match the
// SQL columns, and intentionally self-contained: a saved game must stay
// readable even if data/players.json later changes a rating or drops a
// player, so nothing here is a foreign key into the live player pool.

export interface SavedRosterSlot {
  player_id: number;
  name: string;
  rating: number;
  position_assigned: string;
  bid_amount: number;
  effective_rating: number;
  // Carried so a saved lineup can draw its team-colored silhouettes without
  // looking the player back up — rows saved before these existed render in
  // the neutral default instead.
  team: string | null;
  number: number | null;
}

export interface SavedDraftRound {
  round: number;
  player_id: number;
  player_name: string;
  user_bid: number;
  cpu_bid: number;
  user_passed: boolean;
  cpu_passed: boolean;
  winner: "user" | "cpu" | null;
  amount_paid: number;
  tie: boolean;
  coin_flip: boolean;
  auto_awarded: boolean;
}

export interface SavedSeriesGame {
  game: number;
  user_score: number;
  cpu_score: number;
  user_win: boolean;
  user_home_court: boolean;
}

/** A row of public.games as it comes back from PostgREST. */
export interface GameRecord {
  id: string;
  user_id: string;
  category: CategoryId | string;
  user_roster: SavedRosterSlot[];
  cpu_roster: SavedRosterSlot[];
  user_avg_rating: number;
  cpu_avg_rating: number;
  /** Post-chemistry team rating used in the actual simulation. Null on older rows. */
  user_final_rating?: number | null;
  cpu_final_rating?: number | null;
  series_result: string;
  user_won: boolean;
  draft_history: SavedDraftRound[];
  series_log: SavedSeriesGame[];
  recap_text: string | null;
  // Which recap is stored above: the AI-written one, or the local template.
  // Null on rows written before this column existed.
  recap_source: RecapSource | null;
  /**
   * The weekly challenge this run was played in ("2026-W45"), or null for a
   * normal game. Every try is kept; each player's best try is what ranks.
   */
  challenge_week?: string | null;
  /** 'cpu', 'pvp_async' or 'pvp_live'. Absent on rows from before modes. */
  mode?: string;
  /** For head-to-head games: who the opponent was. */
  opponent_name?: string | null;
  /** Rated CPU games: the CPU level played, and what the game did to your rating (lib/cpuRating). */
  cpu_tier?: string | null;
  rating_change?: number | null;
  played_at: string;
}

/** The same row minus the columns the database fills in itself. */
export type NewGameRecord = Omit<GameRecord, "id" | "played_at">;

export function serializeRoster(roster: Roster): SavedRosterSlot[] {
  return roster.flatMap((entry, slotIndex) =>
    entry
      ? [
          {
            player_id: entry.player.id,
            name: entry.player.name,
            rating: entry.player.rating,
            position_assigned: ROSTER_POSITIONS[slotIndex],
            bid_amount: entry.paid,
            effective_rating: effectiveRating(entry.player.rating, entry.player.positions, slotIndex),
            team: entry.player.teams[0] ?? null,
            number: entry.player.number ?? null,
          },
        ]
      : [],
  );
}

export function serializeDraftHistory(history: HistoryEntry[]): SavedDraftRound[] {
  return history.map((entry) => ({
    round: entry.round,
    player_id: entry.player.id,
    player_name: entry.player.name,
    user_bid: entry.userBid,
    cpu_bid: entry.cpuBid,
    user_passed: entry.userPassed,
    cpu_passed: entry.cpuPassed,
    winner: entry.winner,
    amount_paid: entry.amountPaid,
    tie: entry.tie,
    coin_flip: entry.coinFlip,
    auto_awarded: entry.autoAwarded,
  }));
}

export function serializeSeriesLog(series: SeriesResult): SavedSeriesGame[] {
  return series.games.map((g) => ({
    game: g.game,
    user_score: g.userScore,
    cpu_score: g.cpuScore,
    user_win: g.userWin,
    user_home_court: g.userHomeCourt,
  }));
}

/** Series score written winner-first, e.g. "4-2" whoever took it. */
export function formatSeriesResult(series: SeriesResult): string {
  const hi = Math.max(series.userWins, series.cpuWins);
  const lo = Math.min(series.userWins, series.cpuWins);
  return `${hi}-${lo}`;
}

export function buildGameRecord(params: {
  userId: string;
  category: CategoryId | string;
  userRoster: Roster;
  cpuRoster: Roster;
  history: HistoryEntry[];
  series: SeriesResult;
  recapText: string;
  recapSource: RecapSource;
  challengeWeek?: string | null;
}): NewGameRecord {
  const { userId, category, userRoster, cpuRoster, history, series, recapText, recapSource, challengeWeek } = params;
  return {
    // Left off entirely for normal games, so they save even on a database
    // that hasn't added the challenge column yet.
    ...(challengeWeek ? { challenge_week: challengeWeek } : {}),
    user_id: userId,
    category,
    user_roster: serializeRoster(userRoster),
    cpu_roster: serializeRoster(cpuRoster),
    // numeric(5,2) in the database — round here so what we send matches what
    // comes back, and client-side averages agree with SQL aggregates.
    user_avg_rating: Number(teamStrength(userRoster).toFixed(2)),
    cpu_avg_rating: Number(teamStrength(cpuRoster).toFixed(2)),
    // Post-chemistry ratings: what the simulation actually used.
    user_final_rating: Number((teamStrength(userRoster) + chemistryBoost(userRoster, category)).toFixed(2)),
    cpu_final_rating: Number((teamStrength(cpuRoster) + chemistryBoost(cpuRoster, category)).toFixed(2)),
    series_result: formatSeriesResult(series),
    user_won: series.winner === "user",
    draft_history: serializeDraftHistory(history),
    series_log: serializeSeriesLog(series),
    recap_text: recapText || null,
    recap_source: recapText ? recapSource : null,
  };
}

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

export async function saveGameRecord(client: SupabaseClient, record: NewGameRecord): Promise<SaveResult> {
  const { data, error } = await client.from("games").insert(record).select("id").single();
  if (error || !data) return { ok: false, error: error?.message ?? "No data returned" };
  return { ok: true, id: data.id };
}

/** Fetch a single game by ID (for share pages). */
export async function fetchGameById(client: SupabaseClient, id: string): Promise<GameRecord | null> {
  const { data, error } = await client.from("games").select("*").eq("id", id).single();
  if (error || !data) return null;
  return data as GameRecord;
}

// Stats on the profile page are computed from the full history rather than a
// separate aggregates table, so there is nothing to keep in sync. The cap is
// a safety valve on payload size — well beyond any realistic play count for
// now, and the point at which we'd move these aggregates into SQL.
export const GAME_HISTORY_FETCH_LIMIT = 500;

export async function fetchUserGames(
  client: SupabaseClient,
  userId: string,
): Promise<{ ok: true; games: GameRecord[] } | { ok: false; error: string }> {
  const { data, error } = await client
    .from("games")
    .select("*")
    .eq("user_id", userId)
    .order("played_at", { ascending: false })
    .limit(GAME_HISTORY_FETCH_LIMIT);

  if (error) return { ok: false, error: error.message };
  return { ok: true, games: (data ?? []) as GameRecord[] };
}

export interface LeaderboardRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  games_played: number;
  wins: number;
  losses: number;
  win_pct: number;
  avg_team_rating: number;
  net_wins: number;
  gm_title: string | null;
}

export const LEADERBOARD_MIN_GAMES = 1;
export const LEADERBOARD_SIZE = 10;

export async function fetchLeaderboard(
  client: SupabaseClient,
): Promise<{ ok: true; rows: LeaderboardRow[] } | { ok: false; error: string }> {
  const { data, error } = await client.rpc("get_leaderboard", {
    p_min_games: LEADERBOARD_MIN_GAMES,
    p_limit: LEADERBOARD_SIZE,
  });

  if (error) return { ok: false, error: error.message };
  // numeric columns can arrive as strings depending on the PostgREST version;
  // normalise so callers can format without re-checking the type.
  const rows = ((data ?? []) as LeaderboardRow[]).map((row) => ({
    ...row,
    games_played: Number(row.games_played),
    wins: Number(row.wins),
    losses: Number(row.losses),
    win_pct: Number(row.win_pct),
    avg_team_rating: Number(row.avg_team_rating),
    net_wins: Number((row as unknown as Record<string, unknown>).net_wins ?? Number(row.wins) - Number(row.losses)),
  }));
  return { ok: true, rows: rows.filter((r) => !isFiller(r.user_id)) };
}

export interface ChallengeStandingRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  series_result: string;
  user_won: boolean;
  margin: number;
  team_rating: number;
  /** The CPU team this run faced. Missing until the leaderboard SQL is updated. */
  cpu_rating?: number | null;
  attempts: number;
  /** Which try produced the best run: the tiebreaker after team rating. */
  tries_to_best: number;
  played_at: string;
  gm_title: string | null;
}

export const CHALLENGE_STANDINGS_SIZE = 50;
/** Top 5 weekly finishers earn coins. */
const CHALLENGE_PAID_SLOTS = 5;

export async function fetchChallengeStandings(
  client: SupabaseClient,
  week: string,
): Promise<{ ok: true; rows: ChallengeStandingRow[] } | { ok: false; error: string }> {
  const { data, error } = await client.rpc("get_challenge_leaderboard", {
    p_week: week,
    p_limit: CHALLENGE_STANDINGS_SIZE,
  });
  if (error) return { ok: false, error: error.message };
  const normalized = ((data ?? []) as ChallengeStandingRow[]).map((row) => ({
    ...row,
    display_name: cleanFillerName(row.user_id, row.display_name),
    margin: Number(row.margin),
    team_rating: Number(row.team_rating),
    attempts: Number(row.attempts),
    tries_to_best: Number(row.tries_to_best),
  }));
  // Fillers only hold spots real players haven't taken yet.
  const rows = trimFillers(normalized, (r) => r.user_id, CHALLENGE_PAID_SLOTS);
  return { ok: true, rows };
}
