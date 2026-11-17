/**
 * Featured Mode: a rotating weekly game mode on the home page.
 * Each week a different mode is featured (Budget Challenge, Mystery Draft, etc.)
 * with its own temporary leaderboard that resets on rotation.
 *
 * Uses the same weekly rotation as the challenge system (Sunday midnight ET),
 * but cycles through a different set of modes.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const ZONE = "America/New_York";
// const SUNDAY_RESETS_FROM = Date.parse("2026-11-08T05:00:00Z");

export interface FeaturedModeConfig {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  description: string;
  /** URL to start this mode, with a query param for the featured week */
  href: (week: string) => string;
  /** Badge color for the card */
  color: string;
}

/**
 * All featured modes. They rotate in order, one per week.
 * Add new modes here and they'll automatically enter the rotation.
 */
export const FEATURED_MODES: FeaturedModeConfig[] = [
  {
    id: "budget-challenge",
    name: "Budget Challenge",
    emoji: "💰",
    tagline: "Draft smart on a shoestring",
    description: "Only $15 to build your roster. Every dollar counts — can you find the bargains?",
    href: (week) => `/draft?featured=${week}&mode=budget`,
    color: "#22c55e", // green
  },
  {
    id: "mystery-draft",
    name: "Mystery Draft",
    emoji: "❓",
    tagline: "Draft blind, win big",
    description: "Players are hidden! Spend budget on hints (position, era, team) or bid blind.",
    href: (week) => `/draft?featured=${week}&mode=mystery`,
    color: "#a855f7", // purple
  },
  {
    id: "salary-cap",
    name: "Salary Cap",
    emoji: "📊",
    tagline: "Every player has a price tag",
    description: "Players have set prices. Pick your 5 within the cap — no bidding, pure strategy.",
    href: (week) => `/draft?featured=${week}&mode=salary-cap`,
    color: "#3b82f6", // blue
  },
  {
    id: "all-time-draft",
    name: "All-Time Draft",
    emoji: "👑",
    tagline: "Every legend, one pool",
    description: "All eras combined into one massive pool. Build the greatest team of all time.",
    href: (week) => `/draft?featured=${week}&mode=all-time`,
    color: "#f59e0b", // amber
  },
];

export interface FeaturedWeek {
  /** ISO-style week id, e.g. "2026-W46" */
  week: string;
  mode: FeaturedModeConfig;
  startsAt: Date;
  endsAt: Date;
}

const etParts = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
  weekday: "short",
});

function eastern(t: number) {
  const parts = Object.fromEntries(etParts.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { y: Number(parts.year), m: Number(parts.month) - 1, d: Number(parts.day), hour: Number(parts.hour), weekday };
}

function easternMidnight(y: number, m: number, d: number): number {
  for (const offsetHours of [5, 4]) {
    const t = Date.UTC(y, m, d) + offsetHours * 3_600_000;
    const e = eastern(t);
    if (e.hour === 0 && e.d === new Date(Date.UTC(y, m, d)).getUTCDate()) return t;
  }
  return Date.UTC(y, m, d) + 5 * 3_600_000;
}

export function currentFeaturedMode(now: Date = new Date()): FeaturedWeek {
  const t = now.getTime();
  const e = eastern(t);
  const sunday = Date.UTC(e.y, e.m, e.d) - e.weekday * DAY_MS;
  const nextSunday = sunday + WEEK_MS;
  const sd = new Date(sunday);
  const nd = new Date(nextSunday);

  const thursday = sunday + 4 * DAY_MS;
  const isoYear = new Date(thursday).getUTCFullYear();
  const weekNo = Math.floor((thursday - Date.UTC(isoYear, 0, 1)) / DAY_MS / 7) + 1;
  const week = `${isoYear}-W${String(weekNo).padStart(2, "0")}`;

  // Rotate through featured modes by absolute week count
  const absoluteWeek = Math.floor(thursday / WEEK_MS);
  // Offset by 2 so featured modes and weekly challenges don't share the same rotation index
  const modeIndex = ((absoluteWeek + 2) % FEATURED_MODES.length + FEATURED_MODES.length) % FEATURED_MODES.length;

  return {
    week,
    mode: FEATURED_MODES[modeIndex],
    startsAt: new Date(easternMidnight(sd.getUTCFullYear(), sd.getUTCMonth(), sd.getUTCDate())),
    endsAt: new Date(easternMidnight(nd.getUTCFullYear(), nd.getUTCMonth(), nd.getUTCDate())),
  };
}

/** "2d 4h left", "5h left", "40m left". */
export function featuredTimeLeft(endsAt: Date, now: Date = new Date()): string {
  const ms = Math.max(0, endsAt.getTime() - now.getTime());
  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}
