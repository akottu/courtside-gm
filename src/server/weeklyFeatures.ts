import "server-only";
/**
 * Works out last week's features (src/domain/progression/weeklyFeatures) once, in the bots job, and saves them as
 * one row of weekly_features for the home page to read. Saved once a week, so the home page never loads a week of
 * games; the payout (src/server/leaderboardPayouts payWeeklyFeatures) pays from the saved row.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  featuredWeek,
  pickFeaturedGamesWeek,
  pickFeaturedGms,
  pickFeaturedTeams,
  poolLean,
  type FeaturedPerson,
  type PoolLean,
  type ShownFeatures,
  type WeekGame,
} from "@/domain/progression/weeklyFeatures";
import { weekGameFromRecord, type WeekGameRecord } from "@/domain/progression/weekGame";
import { getPoolEntries } from "@/domain/players/pools";
import { isBot } from "@/domain/pvp/bots";

const COLUMNS =
  "id, user_id, mode, match_mode, category, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating, user_final_rating, cpu_final_rating, series_result, user_won, draft_history, series_log, opponent_name, cpu_tier, rating_change, start_budget, played_at";
const PAGE = 1000;

/** Every game of the week (group games' rows are history only), a page at a time. */
async function weekRows(db: SupabaseClient, from: Date, to: Date): Promise<WeekGameRecord[]> {
  const rows: WeekGameRecord[] = [];
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await db
      .from("games")
      .select(COLUMNS)
      .neq("mode", "group")
      .gte("played_at", from.toISOString())
      .lt("played_at", to.toISOString())
      .order("played_at")
      .range(start, start + PAGE - 1);
    if (error) throw new Error(`weekly features games: ${error.message}`);
    rows.push(...((data ?? []) as unknown as WeekGameRecord[]));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Last week's features, worked out from its games. */
export async function buildWeeklyFeatures(db: SupabaseClient, now = new Date()): Promise<ShownFeatures> {
  const { from, to, ref } = featuredWeek(now);
  const games: WeekGame[] = [];
  for (const r of await weekRows(db, from, to)) {
    try {
      games.push(weekGameFromRecord(r));
    } catch {
      // A row too old or odd to rebuild is left out of the features rather than stopping them.
    }
  }
  const leans = new Map<string, PoolLean>();
  const lean = (pool: string) => {
    if (!leans.has(pool)) leans.set(pool, poolLean(getPoolEntries(pool)));
    return leans.get(pool)!;
  };

  // Names for head-to-head sides first (a series names both), then everyone featured.
  const people = await profilesOf(db, Array.from(new Set(games.filter((g) => g.h2h).map((g) => g.userId))));
  const gms = pickFeaturedGms(games, isBot);
  const teams = pickFeaturedTeams(games, isBot, lean);
  const featuredGames = pickFeaturedGamesWeek(games, (id) => people.get(id)?.name, isBot);

  const featured = new Set<string>([
    ...gms.map((p) => p.userId),
    ...teams.map((p) => p.userId),
    ...featuredGames.flatMap((p) => [p.winner.userId, p.loser.userId].filter((id): id is string => !!id)),
  ]);
  const missing = Array.from(featured).filter((id) => !people.has(id));
  (await profilesOf(db, missing)).forEach((v, k) => people.set(k, v));
  const shown: Record<string, FeaturedPerson> = {};
  featured.forEach((id) => {
    shown[id] = people.get(id) ?? { name: "GM", avatarUrl: null, title: null };
  });
  return { week: ref, gms, teams, games: featuredGames, people: shown };
}

async function profilesOf(db: SupabaseClient, ids: string[]): Promise<Map<string, FeaturedPerson>> {
  const out = new Map<string, FeaturedPerson>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db
      .from("profiles")
      .select("id, display_name, avatar_url, gm_title")
      .in("id", ids.slice(i, i + 200));
    if (error) throw new Error(`weekly features profiles: ${error.message}`);
    for (const p of data ?? [])
      out.set(String(p.id), {
        name: String(p.display_name ?? "GM"),
        avatarUrl: (p.avatar_url as string | null) ?? null,
        title: (p.gm_title as string | null) ?? null,
      });
  }
  return out;
}

/** Last week's saved features; works them out and saves them the first time this runs in a week. */
export async function publishWeeklyFeatures(db: SupabaseClient, now = new Date()): Promise<ShownFeatures> {
  const { ref } = featuredWeek(now);
  const { data, error } = await db.from("weekly_features").select("features").eq("week", ref).maybeSingle();
  if (error) throw new Error(`weekly features: ${error.message}`);
  if (data?.features) return data.features as ShownFeatures;
  const features = await buildWeeklyFeatures(db, now);
  // Two passes at once: the first one saved wins, and both pay from the same picks.
  const { error: saveError } = await db
    .from("weekly_features")
    .upsert({ week: ref, features }, { onConflict: "week", ignoreDuplicates: true });
  if (saveError) throw new Error(`weekly features save: ${saveError.message}`);
  const { data: saved } = await db.from("weekly_features").select("features").eq("week", ref).maybeSingle();
  return (saved?.features as ShownFeatures | undefined) ?? features;
}
