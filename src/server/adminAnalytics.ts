import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isBot } from "@/domain/pvp/bots";
import {
  buildAnalyticsReport,
  dayRange,
  type ActivityRow,
  type AnalyticsReport,
  type EventRow,
} from "@/domain/site/analyticsReport";

/** Every row of a query from `since`, a page at a time. */
async function all<T>(
  db: SupabaseClient,
  table: string,
  columns: string,
  timeColumn: string,
  since: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await db
      .from(table)
      .select(columns)
      .gte(timeColumn, since)
      .order(timeColumn, { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

/**
 * The admin analytics report for the `count` Eastern days ending `last`, with
 * the hour-by-hour view for `day`. AI GM activity is counted separately; the
 * admins' own play is left out.
 */
export async function adminAnalytics(
  db: SupabaseClient,
  last: string,
  count: number,
  day: string,
): Promise<AnalyticsReport> {
  const days = dayRange(last, count);
  // A day early, so Eastern days that start before midnight UTC are covered.
  const since = new Date(Date.parse(`${days[0]}T00:00:00Z`) - 86_400_000).toISOString();

  const [events, games, matches, groups, chats, signups, admins] = await Promise.all([
    all<EventRow>(db, "funnel_events", "at, vid, event, props, device", "at", since),
    all<{ played_at: string; user_id: string }>(db, "games", "played_at, user_id", "played_at", since),
    all<{ created_at: string; host_id: string | null; guest_id: string | null }>(
      db,
      "matches",
      "created_at, host_id, guest_id",
      "created_at",
      since,
    ),
    all<{ created_at: string; host_id: string | null }>(
      db,
      "group_matches",
      "created_at, host_id",
      "created_at",
      since,
    ),
    all<{ created_at: string; user_id: string }>(db, "chat_messages", "created_at, user_id", "created_at", since),
    all<{ created_at: string; id: string }>(db, "profiles", "created_at, id", "created_at", since),
    db.from("admins").select("user_id"),
  ]);
  const staff = new Set((admins.data ?? []).map((a) => a.user_id as string));

  // Real users and AI GMs are both counted (the page filters); the admins are not.
  const counted = (id: string | null | undefined): id is string => Boolean(id) && !staff.has(id!);
  const row = (at: string, user: string, kind: ActivityRow["kind"]): ActivityRow => ({
    at,
    user,
    kind,
    ...(isBot(user) ? { bot: true } : {}),
  });
  const activity: ActivityRow[] = [
    ...games.filter((g) => counted(g.user_id)).map((g) => row(g.played_at, g.user_id, "game")),
    ...matches.flatMap((m) => [m.host_id, m.guest_id].filter(counted).map((u) => row(m.created_at, u, "online"))),
    ...groups.filter((g) => counted(g.host_id)).map((g) => row(g.created_at, g.host_id!, "group")),
    ...chats.filter((c) => counted(c.user_id)).map((c) => row(c.created_at, c.user_id, "chat")),
    ...signups.filter((p) => counted(p.id) && !isBot(p.id)).map((p) => row(p.created_at, p.id, "signup")),
  ];
  return buildAnalyticsReport(events, activity, days, day, new Date());
}
