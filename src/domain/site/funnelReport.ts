/** Turns raw funnel_events rows into the /admin/funnel report. Pure, so it's tested. */

export interface FunnelRow {
  at: string;
  vid: string;
  event: string;
  props: Record<string, unknown>;
  device: string | null;
}

export interface FunnelReport {
  days: number;
  visitors: number;
  newVisitors: number;
  returningVisitors: number;
  /** Of new visitors in the window: how many did each step (any time after arriving). */
  funnel: {
    arrived: number;
    started: number;
    finished: number;
    shared: number;
    cameBack: number;
    cameBackWeek: number;
    weekCohort: number;
  };
  daily: {
    day: string;
    visitors: number;
    newVisitors: number;
    returning: number;
    started: number;
    finished: number;
    shared: number;
  }[];
  places: { place: string; started: number; finished: number }[];
  referrers: { host: string; visitors: number }[];
  devices: { device: string; visitors: number }[];
  shares: { what: string; count: number }[];
  events: number;
}

const TZ = "America/New_York";
export const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });

export function buildFunnelReport(rows: FunnelRow[], days: number, now = Date.now()): FunnelReport {
  const since = now - days * 86_400_000;
  const inWindow = rows.filter((r) => Date.parse(r.at) >= since);

  // Each visitor's first visit, and what they did after it.
  const firstSeen = new Map<string, { at: number; isNew: boolean; referrer: string | null }>();
  for (const r of rows) {
    if (r.event !== "visit") continue;
    const t = Date.parse(r.at);
    const prev = firstSeen.get(r.vid);
    if (!prev || t < prev.at) {
      firstSeen.set(r.vid, {
        at: t,
        isNew: r.props.new_visitor === true && r.props.known_before_tracking !== true,
        referrer: typeof r.props.referrer === "string" ? r.props.referrer : null,
      });
    }
  }
  const did = new Map<string, Set<string>>();
  const cameBackAt = new Map<string, number[]>();
  for (const r of rows) {
    if (!did.has(r.vid)) did.set(r.vid, new Set());
    did.get(r.vid)!.add(r.event);
    if (r.event === "came_back") {
      if (!cameBackAt.has(r.vid)) cameBackAt.set(r.vid, []);
      cameBackAt.get(r.vid)!.push(Date.parse(r.at));
    }
  }

  const newCohort = Array.from(firstSeen.entries()).filter(([, f]) => f.isNew && f.at >= since);
  const has = (vid: string, e: string) => did.get(vid)?.has(e) ?? false;
  const weekCohort = newCohort.filter(([, f]) => f.at <= now - 7 * 86_400_000);
  const funnel = {
    arrived: newCohort.length,
    started: newCohort.filter(([v]) => has(v, "draft_started")).length,
    finished: newCohort.filter(([v]) => has(v, "draft_finished")).length,
    shared: newCohort.filter(([v]) => has(v, "shared")).length,
    cameBack: newCohort.filter(([v]) => has(v, "came_back")).length,
    weekCohort: weekCohort.length,
    cameBackWeek: weekCohort.filter(([v, f]) => (cameBackAt.get(v) ?? []).some((t) => t - f.at <= 7 * 86_400_000))
      .length,
  };

  const visitorsSet = new Set(inWindow.map((r) => r.vid));
  const newSet = new Set(newCohort.map(([v]) => v));

  const byDay = new Map<
    string,
    { v: Set<string>; n: Set<string>; ret: Set<string>; started: number; finished: number; shared: number }
  >();
  // Count back calendar days from today's Eastern date: stepping back 24 hours at a time
  // skips a day when a clock change makes one 23 hours long.
  const [y, m, d] = dayKey(new Date(now).toISOString()).split("-").map(Number);
  for (let i = 0; i <= days; i++)
    byDay.set(new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10), {
      v: new Set(),
      n: new Set(),
      ret: new Set(),
      started: 0,
      finished: 0,
      shared: 0,
    });
  for (const r of inWindow) {
    const d = byDay.get(dayKey(r.at));
    if (!d) continue;
    d.v.add(r.vid);
    if (r.event === "visit" && r.props.new_visitor === true && r.props.known_before_tracking !== true) d.n.add(r.vid);
    if (r.event === "came_back") d.ret.add(r.vid);
    if (r.event === "draft_started") d.started++;
    if (r.event === "draft_finished") d.finished++;
    if (r.event === "shared") d.shared++;
  }

  const placeMap = new Map<string, { started: number; finished: number }>();
  const shareMap = new Map<string, number>();
  for (const r of inWindow) {
    const place = typeof r.props.place === "string" ? r.props.place : "other";
    if (r.event === "draft_started" || r.event === "draft_finished") {
      const p = placeMap.get(place) ?? { started: 0, finished: 0 };
      if (r.event === "draft_started") p.started++;
      else p.finished++;
      placeMap.set(place, p);
    }
    if (r.event === "shared") {
      const what = typeof r.props.what === "string" ? r.props.what : "other";
      shareMap.set(what, (shareMap.get(what) ?? 0) + 1);
    }
  }

  const refMap = new Map<string, number>();
  for (const [, f] of newCohort) refMap.set(f.referrer ?? "direct", (refMap.get(f.referrer ?? "direct") ?? 0) + 1);

  const devMap = new Map<string, Set<string>>();
  for (const r of inWindow) {
    const d = r.device ?? "unknown";
    if (!devMap.has(d)) devMap.set(d, new Set());
    devMap.get(d)!.add(r.vid);
  }

  return {
    days,
    events: inWindow.length,
    visitors: visitorsSet.size,
    newVisitors: newSet.size,
    returningVisitors: new Set(inWindow.filter((r) => r.event === "came_back").map((r) => r.vid)).size,
    funnel,
    daily: Array.from(byDay.entries())
      .map(([day, d]) => ({
        day,
        visitors: d.v.size,
        newVisitors: d.n.size,
        returning: d.ret.size,
        started: d.started,
        finished: d.finished,
        shared: d.shared,
      }))
      .sort((a, b) => b.day.localeCompare(a.day)),
    places: Array.from(placeMap.entries())
      .map(([place, p]) => ({ place, ...p }))
      .sort((a, b) => b.started - a.started),
    referrers: Array.from(refMap.entries())
      .map(([host, visitors]) => ({ host, visitors }))
      .sort((a, b) => b.visitors - a.visitors)
      .slice(0, 8),
    devices: Array.from(devMap.entries())
      .map(([device, s]) => ({ device, visitors: s.size }))
      .sort((a, b) => b.visitors - a.visitors),
    shares: Array.from(shareMap.entries())
      .map(([what, count]) => ({ what, count }))
      .sort((a, b) => b.count - a.count),
  };
}
