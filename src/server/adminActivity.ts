import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BOT_IDS, isBot } from "@/domain/pvp/bots";
import {
  ACTIVITY_PAGE_SIZE,
  modesFor,
  toActivityGame,
  type ActivityPage,
  type ActivityRowIn,
  type ModeFilter,
} from "@/domain/site/activityFeed";
import { easternDayHour, type Audience } from "@/domain/site/analyticsReport";

const COLUMNS =
  "id, played_at, user_id, mode, category, opponent_name, cpu_tier, series_result, user_won, user_avg_rating, cpu_avg_rating, user_final_rating, cpu_final_rating, rating_change, challenge_week";
const BOT_LIST = `(${BOT_IDS.join(",")})`;

/**
 * A page of every saved game, newest first: real users (admins included,
 * marked), AI GMs or both, in a mode or group of modes, older than `before`.
 */
export async function adminActivity(
  db: SupabaseClient,
  who: Audience,
  mode: ModeFilter,
  before: string | null,
  today: string,
  now: Date,
): Promise<ActivityPage> {
  const modes = modesFor(mode);
  let query = db.from("games").select(COLUMNS).order("played_at", { ascending: false });
  if (who === "people") query = query.not("user_id", "in", BOT_LIST);
  if (who === "ai") query = query.in("user_id", BOT_IDS);
  if (modes) query = query.in("mode", modes);
  if (before) query = query.lt("played_at", before);

  // Today's games in the same modes, for the header (at most a day and a bit of rows).
  let recent = db
    .from("games")
    .select("played_at, user_id, mode")
    .gte("played_at", new Date(now.getTime() - 30 * 3600_000).toISOString())
    .limit(10_000);
  if (modes) recent = recent.in("mode", modes);

  const [page, admins, latest] = await Promise.all([
    query.limit(ACTIVITY_PAGE_SIZE + 1),
    db.from("admins").select("user_id"),
    recent,
  ]);
  if (page.error) throw new Error(`games: ${page.error.message}`);
  if (latest.error) throw new Error(`today: ${latest.error.message}`);
  const rows = (page.data ?? []) as unknown as ActivityRowIn[];
  const shown = rows.slice(0, ACTIVITY_PAGE_SIZE);
  const staff = new Set((admins.data ?? []).map((a) => a.user_id as string));

  const ids = Array.from(new Set(shown.map((r) => r.user_id)));
  const { data: people, error } = ids.length
    ? await db.from("profiles").select("id, display_name, avatar_url").in("id", ids)
    : { data: [], error: null };
  if (error) throw new Error(`profiles: ${error.message}`);
  const byId = new Map(
    (people ?? []).map((p) => [
      p.id as string,
      { name: (p.display_name as string | null) ?? "Unnamed GM", avatar: p.avatar_url as string | null },
    ]),
  );

  // Game rows by whose they are; drafts count a head-to-head game (a row per side) once,
  // as the home page's "drafts played today" does.
  const counts = { people: 0, ai: 0, drafts: 0 };
  let h2h = 0;
  for (const g of latest.data ?? []) {
    if (easternDayHour(g.played_at as string).day !== today) continue;
    if (isBot(g.user_id as string)) counts.ai++;
    else counts.people++;
    if (g.mode === "pvp_async" || g.mode === "pvp_live") h2h++;
    else counts.drafts++;
  }
  counts.drafts += Math.ceil(h2h / 2);

  return {
    games: shown.map((r) =>
      toActivityGame(r, byId.get(r.user_id), isBot(r.user_id) ? "ai" : staff.has(r.user_id) ? "admin" : "person"),
    ),
    next: rows.length > ACTIVITY_PAGE_SIZE ? shown[shown.length - 1].played_at : null,
    today: counts,
  };
}
