import { CATEGORIES } from "@/domain/players/categories";
import type { CategoryId } from "@/domain/types";

/**
 * The weekly challenge: one seeded draft that everyone plays. A new one starts
 * every Saturday night at midnight US Eastern (Sunday 12:00 AM, following
 * daylight saving). The game type rotates through the categories week by week.
 *
 * Weeks used to start Monday 12:00 AM at a fixed UTC-5. 2026-W45 began under
 * that rule and runs until the first Sunday reset, so its id, seed and
 * leaderboard carry over untouched.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const ZONE = "America/New_York";
/** The first Sunday-midnight reset (Sun Nov 8, 2026, 12:00 AM EST). */
const SUNDAY_RESETS_FROM = Date.parse("2026-11-08T05:00:00Z");
const OLD_WEEK_OFFSET_MS = 5 * 60 * 60 * 1000; // old rule: Monday 00:00 at UTC-5

export interface WeeklyChallenge {
  /** ISO-style week id, e.g. "2026-W45". Stored on each entry. */
  week: string;
  category: CategoryId;
  categoryName: string;
  startsAt: Date;
  endsAt: Date;
}

export function challengeSeed(week: string): string {
  return `courtside-challenge-${week}`;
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

/** A moment's Eastern calendar date, hour and weekday (0 Sunday). */
export function eastern(t: number) {
  const parts = Object.fromEntries(etParts.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { y: Number(parts.year), m: Number(parts.month) - 1, d: Number(parts.day), hour: Number(parts.hour), weekday };
}

/** The instant of 12:00 AM Eastern on a calendar date (EDT or EST, whichever applies). */
export function easternMidnight(y: number, m: number, d: number): number {
  for (const offsetHours of [5, 4]) {
    const t = Date.UTC(y, m, d) + offsetHours * 3_600_000;
    const e = eastern(t);
    if (e.hour === 0 && e.d === new Date(Date.UTC(y, m, d)).getUTCDate()) return t;
  }
  return Date.UTC(y, m, d) + 5 * 3_600_000; // unreachable in practice
}

/** Week id and game type from a calendar date inside the week (its Thursday). */
function weekFrom(thursdayUtc: number, startsAt: number, endsAt: number): WeeklyChallenge {
  const thursday = new Date(thursdayUtc);
  const isoYear = thursday.getUTCFullYear();
  const weekNo = Math.floor((thursdayUtc - Date.UTC(isoYear, 0, 1)) / DAY_MS / 7) + 1;
  // Rotate game types by absolute week count so the order never resets at New Year.
  const absoluteWeek = Math.floor(thursdayUtc / WEEK_MS);
  const category = CATEGORIES[((absoluteWeek % CATEGORIES.length) + CATEGORIES.length) % CATEGORIES.length];
  return {
    week: `${isoYear}-W${String(weekNo).padStart(2, "0")}`,
    category: category.id,
    categoryName: category.name,
    startsAt: new Date(startsAt),
    endsAt: new Date(endsAt),
  };
}

export function currentChallenge(now: Date = new Date()): WeeklyChallenge {
  const t = now.getTime();
  if (t < SUNDAY_RESETS_FROM) {
    // Old rule: Monday 00:00 at UTC-5. The last of these weeks ends at the first Sunday reset.
    const shifted = new Date(t - OLD_WEEK_OFFSET_MS);
    const dayIndex = (shifted.getUTCDay() + 6) % 7; // Monday = 0
    const monday = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - dayIndex * DAY_MS;
    const start = monday + OLD_WEEK_OFFSET_MS;
    return weekFrom(monday + 3 * DAY_MS, start, Math.min(start + WEEK_MS, SUNDAY_RESETS_FROM));
  }
  // Sunday 12:00 AM Eastern to the next one. Calendar math on the Eastern date.
  const e = eastern(t);
  const sunday = Date.UTC(e.y, e.m, e.d) - e.weekday * DAY_MS; // the Eastern calendar date of this week's Sunday
  const nextSunday = sunday + WEEK_MS;
  const sd = new Date(sunday);
  const nd = new Date(nextSunday);
  return weekFrom(
    sunday + 4 * DAY_MS,
    easternMidnight(sd.getUTCFullYear(), sd.getUTCMonth(), sd.getUTCDate()),
    easternMidnight(nd.getUTCFullYear(), nd.getUTCMonth(), nd.getUTCDate()),
  );
}

/** The week before this one. */
export function previousChallenge(now: Date = new Date()): WeeklyChallenge {
  return currentChallenge(new Date(currentChallenge(now).startsAt.getTime() - 1));
}

/** "2d 4h left", "5h left", "40m left". */
export function timeLeft(endsAt: Date, now: Date = new Date()): string {
  const ms = Math.max(0, endsAt.getTime() - now.getTime());
  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h left`;
  return `${minutes}m left`;
}
