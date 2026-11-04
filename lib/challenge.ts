import { CATEGORIES } from "./categories";
import type { CategoryId } from "./types";

/**
 * The weekly challenge: one seeded draft that everyone plays. A new one starts
 * every Monday at midnight US Eastern (fixed at UTC-5, so during daylight time
 * the switch lands at 1am Eastern). The game type rotates through the
 * categories week by week.
 */

const WEEK_START_OFFSET_MS = 5 * 60 * 60 * 1000; // Monday 00:00 at UTC-5
const DAY_MS = 24 * 60 * 60 * 1000;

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

export function currentChallenge(now: Date = new Date()): WeeklyChallenge {
  // Shift so "Monday 00:00 Eastern" lines up with a UTC Monday midnight, then
  // do all the calendar math in UTC.
  const shifted = new Date(now.getTime() - WEEK_START_OFFSET_MS);
  const dayIndex = (shifted.getUTCDay() + 6) % 7; // Monday = 0
  const monday = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - dayIndex * DAY_MS;

  // ISO week number: the week containing that week's Thursday.
  const thursday = new Date(monday + 3 * DAY_MS);
  const isoYear = thursday.getUTCFullYear();
  const jan1 = Date.UTC(isoYear, 0, 1);
  const weekNo = Math.floor((thursday.getTime() - jan1) / DAY_MS / 7) + 1;
  const week = `${isoYear}-W${String(weekNo).padStart(2, "0")}`;

  // Rotate game types by absolute week count so the order never resets at New Year.
  const absoluteWeek = Math.floor(monday / (7 * DAY_MS));
  const category = CATEGORIES[((absoluteWeek % CATEGORIES.length) + CATEGORIES.length) % CATEGORIES.length];

  return {
    week,
    category: category.id,
    categoryName: category.name,
    startsAt: new Date(monday + WEEK_START_OFFSET_MS),
    endsAt: new Date(monday + 7 * DAY_MS + WEEK_START_OFFSET_MS),
  };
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
