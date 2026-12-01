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
 * the hour-by-hour view for `day`. The site's AI GMs and the admins are left out.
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
  // The admin's own play is left out, as it is from the visitor counts.
  const staff = new Set((admins.data ?? []).map((a) => a.user_id as string));

  const person = (id: string | null | undefined): id is string => Boolean(id) && !isBot(id) && !staff.has(id!);
  const activity: ActivityRow[] = [
    ...games.filter((g) => person(g.user_id)).map((g) => ({ at: g.played_at, user: g.user_id, kind: "game" as const })),
    ...matches.flatMap((m) =>
      [m.host_id, m.guest_id].filter(person).map((user) => ({ at: m.created_at, user, kind: "online" as const })),
    ),
    ...groups
      .filter((g) => person(g.host_id))
      .map((g) => ({ at: g.created_at, user: g.host_id!, kind: "group" as const })),
    ...chats
      .filter((c) => person(c.user_id))
      .map((c) => ({ at: c.created_at, user: c.user_id, kind: "chat" as const })),
    ...signups.filter((p) => person(p.id)).map((p) => ({ at: p.created_at, user: p.id, kind: "signup" as const })),
  ];
  return buildAnalyticsReport(events, activity, days, day, new Date());
}
