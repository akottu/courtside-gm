import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanFillerName, isFiller, trimFillers } from "@/domain/pvp/fillers";
import type { GameRecord, NewGameRecord } from "@/domain/gameRecord";
import { isUuid } from "@/domain/ids";
import { postAsUser } from "./getAccessToken";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

/** Saves a finished CPU game; the server checks it (src/app/api/games) and owns its rating columns. */
export async function saveGameRecord(
  record: NewGameRecord,
  fromLink = false,
  /** Played against someone else's "beat my lineup" challenge: its id (it opens that challenge's pool). */
  lineupChallenge: string | null = null,
): Promise<SaveResult> {
  const res = await postAsUser<{ id: string }>("/api/games", {
    ...record,
    ...(fromLink ? { from_link: true } : {}),
    ...(lineupChallenge ? { lineup_challenge: lineupChallenge } : {}),
  });
  return res.ok ? { ok: true, id: res.id } : { ok: false, error: res.error };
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

/**
 * The columns achievements read (src/domain/progression/achievements): every
 * game column except the opponent's roster and the rest the badges never look
 * at, so a long history downloads less.
 */
export const ACHIEVEMENT_GAME_COLUMNS =
  "id, played_at, mode, match_mode, resigned, category, challenge_week, cpu_tier, opponent_name, user_won, series_result, user_avg_rating, cpu_avg_rating, user_final_rating, cpu_final_rating, user_roster, series_log, draft_history";

/**
 * A player's latest games (up to GAME_HISTORY_FETCH_LIMIT), newest first, for
 * achievements. With `after`, only the ones played since then (to add a game
 * just finished without downloading the whole history again).
 */
export async function fetchUserGames(
  client: SupabaseClient,
  userId: string,
  after?: string,
): Promise<{ ok: true; games: GameRecord[] } | { ok: false; error: string }> {
  let q = client.from("games").select(ACHIEVEMENT_GAME_COLUMNS).eq("user_id", userId);
  if (after) q = q.gt("played_at", after);
  const { data, error } = await q.order("played_at", { ascending: false }).limit(GAME_HISTORY_FETCH_LIMIT);

  if (error) return { ok: false, error: error.message };
  return { ok: true, games: (data ?? []) as unknown as GameRecord[] };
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
  /** Which try produced the best run: the tiebreaker after power. */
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

/** A saved game with its owner's display name (for /game/<id>); null when there's no such game. */
export async function fetchGameWithOwner(
  client: SupabaseClient,
  id: string,
): Promise<{ game: GameRecord; ownerName: string } | null> {
  // A link that can't be a game id (cut short, mistyped) is no such game, not a failed load.
  if (!isUuid(id)) return null;
  const { data, error } = await client
    .from("games")
    .select("*, profiles!inner(display_name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const owner = (data as Record<string, unknown>).profiles as { display_name: string } | null;
  return { game: data as unknown as GameRecord, ownerName: owner?.display_name ?? "GM" };
}
