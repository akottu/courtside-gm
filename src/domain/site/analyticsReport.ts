/**
 * The admin analytics report (/admin/analytics): who came to the site and what
 * they did, per Eastern day, and hour by hour for one chosen day.
 *
 * Two sources, counted separately because they identify people differently:
 *  - funnel_events (src/data/track): browsers, by their anonymous id. Real
 *    visitors only: bots, crawlers, the admin and ?notrack=1 devices never send.
 *  - saved rows (games, online matches, group drafts, chat, sign-ups): accounts.
 *    The site's AI GMs are left out before the rows get here.
 */

export interface EventRow {
  at: string;
  vid: string;
  event: string;
  props: Record<string, unknown> | null;
  device: string | null;
}

/** Something a signed-in account did, at a time. */
export interface ActivityRow {
  at: string;
  user: string;
  kind: "game" | "online" | "group" | "chat" | "signup";
}

export interface AnalyticsDay {
  day: string;
  /** Browsers that did anything. */
  visitors: number;
  /** Browsers that did anything while signed in. */
  signedIn: number;
  /** First-ever visit from this browser. */
  newVisitors: number;
  /** Visitors who'd been here on an earlier day. */
  returning: number;
  /** Accounts that played, chatted or started a game. */
  players: number;
  signups: number;
  draftsStarted: number;
  draftsFinished: number;
  /** Games saved by people (CPU and alternative modes). */
  games: number;
  online: number;
  groups: number;
  chats: number;
  shares: number;
  /** Share of visitors on a phone (0–1), or null with no device info. */
  phone: number | null;
  /** Where new visits came from, most first (direct visits aren't listed). */
  referrers: { host: string; visits: number }[];
}

export interface AnalyticsHour {
  hour: number;
  visitors: number;
  signedIn: number;
  draftsStarted: number;
  games: number;
  signups: number;
  players: number;
}

export interface AnalyticsReport {
  /** Oldest first. */
  days: AnalyticsDay[];
  /** The day the hours are for. */
  day: string;
  hours: AnalyticsHour[];
  /** Where people started drafts on that day, most first. */
  places: { place: string; drafts: number }[];
  /** When the report was built (ISO). */
  builtAt: string;
}

const EASTERN = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

/** An instant's Eastern day ("2026-11-30") and hour (0–23). */
export function easternDayHour(iso: string | Date): { day: string; hour: number } {
  const parts = Object.fromEntries(
    EASTERN.formatToParts(typeof iso === "string" ? new Date(iso) : iso).map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
}

/** The `count` Eastern days ending with `last`, oldest first. */
export function dayRange(last: string, count: number): string[] {
  const [y, m, d] = last.split("-").map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const t = new Date(Date.UTC(y, m - 1, d - i, 12));
    out.push(t.toISOString().slice(0, 10));
  }
  return out;
}

const signedInOf = (e: EventRow) => e.props?.signed_in === true;

export function buildAnalyticsReport(
  events: EventRow[],
  activity: ActivityRow[],
  days: string[],
  day: string,
  builtAt: Date,
): AnalyticsReport {
  type Acc = {
    visitors: Set<string>;
    signedIn: Set<string>;
    newVisitors: Set<string>;
    returning: Set<string>;
    phones: Set<string>;
    withDevice: Set<string>;
    players: Set<string>;
    counts: Record<string, number>;
    referrers: Map<string, number>;
  };
  const fresh = (): Acc => ({
    visitors: new Set(),
    signedIn: new Set(),
    newVisitors: new Set(),
    returning: new Set(),
    phones: new Set(),
    withDevice: new Set(),
    players: new Set(),
    counts: {},
    referrers: new Map(),
  });
  const byDay = new Map(days.map((d) => [d, fresh()]));
  const hourly = Array.from({ length: 24 }, () => ({
    visitors: new Set<string>(),
    signedIn: new Set<string>(),
    players: new Set<string>(),
    draftsStarted: 0,
    games: 0,
    signups: 0,
  }));
  const places = new Map<string, number>();
  const bump = (a: Acc, key: string) => (a.counts[key] = (a.counts[key] ?? 0) + 1);

  for (const e of events) {
    const { day: d, hour } = easternDayHour(e.at);
    const a = byDay.get(d);
    if (!a) continue;
    a.visitors.add(e.vid);
    if (signedInOf(e)) a.signedIn.add(e.vid);
    if (e.device) {
      a.withDevice.add(e.vid);
      if (e.device === "phone") a.phones.add(e.vid);
    }
    if (e.event === "visit") {
      if (e.props?.new_visitor === true && e.props?.known_before_tracking !== true) a.newVisitors.add(e.vid);
      const ref = typeof e.props?.referrer === "string" ? (e.props.referrer as string) : null;
      if (ref) a.referrers.set(ref, (a.referrers.get(ref) ?? 0) + 1);
    }
    if (e.event === "came_back") a.returning.add(e.vid);
    if (e.event === "draft_started") bump(a, "draftsStarted");
    if (e.event === "draft_finished") bump(a, "draftsFinished");
    if (e.event === "shared") bump(a, "shares");
    if (d === day) {
      const h = hourly[hour];
      h.visitors.add(e.vid);
      if (signedInOf(e)) h.signedIn.add(e.vid);
      if (e.event === "draft_started") {
        h.draftsStarted++;
        const place = typeof e.props?.place === "string" ? (e.props.place as string) : "other";
        places.set(place, (places.get(place) ?? 0) + 1);
      }
    }
  }

  for (const r of activity) {
    const { day: d, hour } = easternDayHour(r.at);
    const a = byDay.get(d);
    if (!a) continue;
    if (r.kind !== "signup") a.players.add(r.user);
    bump(a, r.kind);
    if (d === day) {
      const h = hourly[hour];
      if (r.kind !== "signup") h.players.add(r.user);
      if (r.kind === "game") h.games++;
      if (r.kind === "signup") h.signups++;
    }
  }

  return {
    days: days.map((d) => {
      const a = byDay.get(d)!;
      const c = (k: string) => a.counts[k] ?? 0;
      return {
        day: d,
        visitors: a.visitors.size,
        signedIn: a.signedIn.size,
        newVisitors: a.newVisitors.size,
        returning: a.returning.size,
        players: a.players.size,
        signups: c("signup"),
        draftsStarted: c("draftsStarted"),
        draftsFinished: c("draftsFinished"),
        games: c("game"),
        online: c("online"),
        groups: c("group"),
        chats: c("chat"),
        shares: c("shares"),
        phone: a.withDevice.size > 0 ? a.phones.size / a.withDevice.size : null,
        referrers: Array.from(a.referrers.entries())
          .sort((x, y) => y[1] - x[1])
          .slice(0, 8)
          .map(([host, visits]) => ({ host, visits })),
      };
    }),
    day,
    hours: hourly.map((h, hour) => ({
      hour,
      visitors: h.visitors.size,
      signedIn: h.signedIn.size,
      draftsStarted: h.draftsStarted,
      games: h.games,
      signups: h.signups,
      players: h.players.size,
    })),
    places: Array.from(places.entries())
      .sort((x, y) => y[1] - x[1])
      .map(([place, drafts]) => ({ place, drafts })),
    builtAt: builtAt.toISOString(),
  };
}
