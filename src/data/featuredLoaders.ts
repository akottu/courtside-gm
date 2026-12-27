/**
 * The home page's weekly features (the same for everyone): last week's Featured Games and Team of the Week. Loaded
 * the same way in the browser and by the weekly payout (src/server/leaderboardPayouts payFeaturedGames), so the
 * games shown are the games paid.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  featuredWeek,
  h2hGames,
  pickFeaturedGames,
  type FeaturedGame,
  type H2hRow,
} from "@/domain/progression/featuredGames";
import { isBot } from "@/domain/pvp/bots";

const num = (v: unknown) => Number(v) || 0;

/** The names (and pictures) of these players. */
async function profilesOf(
  db: SupabaseClient,
  ids: string[],
): Promise<Map<string, { name: string; avatarUrl: string | null }>> {
  const out = new Map<string, { name: string; avatarUrl: string | null }>();
  if (ids.length === 0) return out;
  const { data } = await db.from("profiles").select("id, display_name, avatar_url").in("id", ids);
  for (const p of data ?? []) {
    out.set(String(p.id), { name: String(p.display_name ?? "GM"), avatarUrl: (p.avatar_url as string | null) ?? null });
  }
  return out;
}

export interface FeaturedGames {
  /** The featured week's Monday ("2026-12-21"). */
  week: string;
  games: FeaturedGame[];
}

/** Last week's Featured Games (src/domain/progression/featuredGames). */
export async function loadFeaturedGames(db: SupabaseClient, now = new Date()): Promise<FeaturedGames> {
  const { from, to, ref } = featuredWeek(now);
  const { data, error } = await db
    .from("games")
    .select(
      "id, user_id, opponent_name, played_at, user_won, series_result, series_log, user_avg_rating, cpu_avg_rating, user_final_rating, cpu_final_rating, rating_change, match_mode, category",
    )
    .in("mode", ["pvp_async", "pvp_live"])
    .gte("played_at", from.toISOString())
    .lt("played_at", to.toISOString())
    .limit(5000);
  if (error) throw new Error(`featured games: ${error.message}`);
  const rows: H2hRow[] = (data ?? []).map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    opponentName: String(r.opponent_name ?? "GM"),
    playedAt: String(r.played_at),
    userWon: Boolean(r.user_won),
    seriesResult: String(r.series_result),
    scores: (Array.isArray(r.series_log) ? r.series_log : []).map((g: Record<string, unknown>) => ({
      user: num(g.user_score),
      opp: num(g.cpu_score),
    })),
    userPower: num(r.user_final_rating ?? r.user_avg_rating),
    oppPower: num(r.cpu_final_rating ?? r.cpu_avg_rating),
    ratingChange: r.rating_change === null || r.rating_change === undefined ? null : num(r.rating_change),
    mode: String(r.match_mode ?? "standard"),
    category: String(r.category),
  }));
  const names = await profilesOf(db, Array.from(new Set(rows.map((r) => r.userId))));
  const games = pickFeaturedGames(h2hGames(rows, (id) => names.get(id)?.name, isBot));
  return { week: ref, games };
}

export interface TeamOfTheWeek {
  week: string;
  gameId: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  power: number;
  won: boolean;
  seriesResult: string;
  mode: string;
  category: string;
  roster: { name: string; team: string; number: number | null; season: number | null; position: string }[];
}

/** Last week's Team of the Week: the strongest team a real person built (team power, chemistry in), any game. */
export async function loadTeamOfTheWeek(db: SupabaseClient, now = new Date()): Promise<TeamOfTheWeek | null> {
  const { from, to, ref } = featuredWeek(now);
  const { data, error } = await db
    .from("games")
    .select(
      "id, user_id, user_roster, user_final_rating, user_avg_rating, user_won, series_result, mode, match_mode, category",
    )
    .neq("mode", "group") // group games' rows are history only
    .gte("played_at", from.toISOString())
    .lt("played_at", to.toISOString())
    .not("user_final_rating", "is", null)
    .order("user_final_rating", { ascending: false })
    .limit(40);
  if (error) throw new Error(`team of the week: ${error.message}`);
  const best = (data ?? []).find((r) => !isBot(String(r.user_id)) && Array.isArray(r.user_roster));
  if (!best) return null;
  const who = (await profilesOf(db, [String(best.user_id)])).get(String(best.user_id));
  return {
    week: ref,
    gameId: String(best.id),
    userId: String(best.user_id),
    name: who?.name ?? "GM",
    avatarUrl: who?.avatarUrl ?? null,
    power: num(best.user_final_rating ?? best.user_avg_rating),
    won: Boolean(best.user_won),
    seriesResult: String(best.series_result),
    mode: String(best.match_mode ?? best.mode),
    category: String(best.category),
    roster: (best.user_roster as Record<string, unknown>[]).map((p) => ({
      name: String(p.name ?? ""),
      team: String(p.team ?? ""),
      number: typeof p.number === "number" ? p.number : null,
      season: typeof p.season === "number" ? p.season : null,
      position: String(p.position_assigned ?? (Array.isArray(p.positions) ? p.positions[0] : "") ?? ""),
    })),
  };
}
