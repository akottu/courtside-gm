/**
 * Starting-state builders for the site's admin reports (funnel, analytics,
 * recent activity).
 */
import type { FunnelRow } from "@/domain/site/funnelReport";
import type { ActivityRow, AnalyticsDay, EventRow } from "@/domain/site/analyticsReport";
import type { ActivityRowIn } from "@/domain/site/activityFeed";

export const DAY_MS = 86_400_000;

/** The instant `days` days before `now` (ms), as ISO. */
export const daysBefore = (now: number, days: number) => new Date(now - days * DAY_MS).toISOString();

/** A funnel_events row as /api/admin/funnel reads it. */
export const funnelRow = (
  vid: string,
  event: string,
  at: string,
  props: Record<string, unknown> = {},
  device: string | null = "phone",
): FunnelRow => ({ at, vid, event, props, device });

/** A funnel_events row as the analytics report reads it (props may be null). */
export const eventRow = (
  at: string,
  vid: string,
  event: string,
  props: Record<string, unknown> | null = {},
  device: string | null = "phone",
): EventRow => ({ at, vid, event, props, device });

/** Something an account did. */
export const activityRow = (at: string, user: string, kind: ActivityRow["kind"], bot = false): ActivityRow =>
  bot ? { at, user, kind, bot: true } : { at, user, kind };

/** An analytics day with nothing in it, for building a day by hand. */
export const emptyAnalyticsDay = (day: string, overrides: Partial<AnalyticsDay> = {}): AnalyticsDay => ({
  day,
  visitors: 0,
  signedIn: 0,
  newVisitors: 0,
  returning: 0,
  players: 0,
  signups: 0,
  draftsStarted: 0,
  draftsFinished: 0,
  games: 0,
  online: 0,
  groups: 0,
  chats: 0,
  shares: 0,
  phone: null,
  referrers: [],
  aiGms: { players: 0, games: 0, online: 0, groups: 0, chats: 0 },
  ...overrides,
});

/** A saved games row as the admin activity page reads it: a lost Standard game unless overridden. */
export const savedGameRow = (overrides: Partial<ActivityRowIn> = {}): ActivityRowIn => ({
  id: "game-1",
  played_at: "2026-12-01T15:00:00Z",
  user_id: "user-1",
  mode: "cpu",
  category: "all-decades",
  opponent_name: null,
  cpu_tier: null,
  series_result: "4-1",
  user_won: false,
  user_avg_rating: 85,
  cpu_avg_rating: 85,
  rating_change: null,
  challenge_week: null,
  ...overrides,
});
