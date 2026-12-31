/**
 * The Daily Mode (once the Weekly Mode): one alternative mode against the CPU,
 * a new one each day from MODE_DAILY_FROM (before, one mode all week), at one
 * CPU level. Each day it's played on that day's Daily
 * Draft pool, with a seeded draft that's the same for everyone that day. A
 * player gets one ranked try a day (replays are practice), and each day has its
 * own board, its top 5 paid the next day like the Daily Draft's. Weeks before
 * MODE_WEEK_DAILY_FROM had one board of each player's best day, paid when the
 * week closed. It's free even if the mode is locked.
 *
 * A week runs from Thursday 12:00 AM Eastern (Wednesday night) to the next.
 * Its id is that Thursday's date ("2026-12-03"). The mode rotates through
 * MODE_WEEK_MODES in order; the CPU level is drawn from the id.
 */
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { poolSize } from "@/domain/players/pools";
import { STABLE_POOLS } from "@/domain/players/stablePools";
import { random, withSeed } from "@/domain/rng";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import type { GameMode } from "@/domain/modes/modeRecord";
import { dailyTheme } from "./dailyThemes";
import { boardLevel, modeWeekCpu } from "./boardLevels";
import { eastern, easternMidnight } from "./weeklyChallenge";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const THURSDAY = 4;

/** The modes that take turns, in order (each a 1v1 mode played against the CPU). */
export const MODE_WEEK_MODES: GameMode[] = [
  "blacktop",
  "mystery",
  "second-price",
  "full-gm",
  "nomination",
  "sunk-cost",
  "xfactor",
  "package-deal",
  "deficit",
  "downhill",
  "falling-price",
];

/**
 * Modes that join the rotation from a week on. A week's mode is picked from
 * the list as it stood that week, so adding modes never changes a week that
 * has started (or one already played). `from` must be a Thursday still to
 * come when the change ships.
 */
export const MODE_WEEK_JOINERS: { from: string; modes: GameMode[] }[] = [
  { from: "2026-12-17", modes: ["give-and-take", "luxury-tax", "steal", "bidding-war"] },
  { from: "2026-12-24", modes: ["one-man-show"] },
  { from: "2026-12-31", modes: ["snake-draft", "locker-room", "pick-auction", "stock-market"] },
];

/** The rotation as it stands in the week starting on this Thursday ("2026-12-17"). */
export function modeWeekRotation(weekId: string): GameMode[] {
  return [...MODE_WEEK_MODES, ...MODE_WEEK_JOINERS.filter((j) => j.from <= weekId).flatMap((j) => j.modes)];
}

export interface ModeWeek {
  /** The Thursday it starts, Eastern ("2026-12-03"). */
  id: string;
  mode: GameMode;
  cpu: CpuTier;
  startsAt: Date;
  endsAt: Date;
}

/** One day of a week: its pool, and the base of its seed (each try adds its own, so every try draws its own players). */
export interface ModeWeekDay extends ModeWeek {
  /** The Eastern day ("2026-12-05"). */
  day: string;
  pool: string;
  seed: string;
}

/**
 * The first Eastern day with its own mode and CPU level (Friday Jan 1, 2027): the Daily Mode. Days before it play
 * their week's mode. Weeks stay as they were (ids, the rotation's joiners), so stored tries keep their week.
 */
export const MODE_DAILY_FROM = "2027-01-01";

/** Whether a day ("2027-01-02") has its own mode, not its week's. */
const hasDailyMode = (day: string): boolean => day >= MODE_DAILY_FROM;

const ID = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n: number) => String(n).padStart(2, "0");
const dateOf = (t: Date) => `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;

/** The week that starts on a Thursday (as a UTC calendar date). */
function weekOf(thursdayUtc: number): ModeWeek {
  const t = new Date(thursdayUtc);
  const next = new Date(thursdayUtc + WEEK_MS);
  const id = dateOf(t);
  // Weeks since 1970 (a Thursday), so the rotation never resets.
  const n = Math.round(thursdayUtc / WEEK_MS);
  const rotation = modeWeekRotation(id);
  const mode = rotation[((n % rotation.length) + rotation.length) % rotation.length];
  // From its new rules a week's CPU comes from the board's range (boardLevels); before, any level.
  const cpu =
    modeWeekCpu(id) ??
    withSeed(`mode-week-${id}:setup`, () => CPU_TIER_IDS[Math.floor(random("mode-week-cpu") * CPU_TIER_IDS.length)]);
  return {
    id,
    mode,
    cpu,
    startsAt: new Date(easternMidnight(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())),
    endsAt: new Date(easternMidnight(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate())),
  };
}

/** The Eastern day of a moment ("2026-12-05"). */
export function easternDay(now: Date): string {
  const e = eastern(now.getTime());
  return `${e.y}-${pad(e.m + 1)}-${pad(e.d)}`;
}

/**
 * A day of a week: the Daily Draft's pool that day, or, when that pool is too
 * small for the week's mode (Full GM needs 26), one of the big pools drawn
 * from the day.
 */
export function modeWeekDay(week: ModeWeek, day: string): ModeWeekDay {
  const noon = new Date(`${day}T17:00:00Z`); // midday Eastern, whatever the season
  const daily = dailyTheme(noon).theme.id;
  const own = hasDailyMode(day) ? dailyModeOf(week, day) : week;
  const needed = poolPlayersNeeded(own.mode);
  const fits = STABLE_POOLS.filter((p) => poolSize(p) >= needed);
  const pool =
    poolSize(daily) >= needed
      ? daily
      : withSeed(`mode-week-${week.id}:${day}`, () => fits[Math.floor(random("mode-week-pool") * fits.length)]);
  return { ...week, mode: own.mode, cpu: own.cpu, day, pool, seed: `mode-week-${week.id}-${day}` };
}

/**
 * A Daily Mode day's mode and CPU: the next mode in the rotation (as it stood that day's week) each day, so no
 * two days in a row repeat, and a CPU level drawn from the board's range for the day.
 */
function dailyModeOf(week: ModeWeek, day: string): { mode: GameMode; cpu: CpuTier } {
  const m = ID.exec(day);
  if (!m) throw new Error(`not a day: ${day}`);
  // Days since 1970, so the rotation never resets.
  const n = Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS);
  const rotation = modeWeekRotation(week.id);
  return { mode: rotation[n % rotation.length], cpu: boardLevel("modeWeek", day) };
}

/** The week under way at `now`. */
export function currentModeWeek(now: Date): ModeWeek {
  const e = eastern(now.getTime());
  const back = (e.weekday - THURSDAY + 7) % 7;
  return weekOf(Date.UTC(e.y, e.m, e.d) - back * DAY_MS);
}

/** Today in the week under way: the week, today's pool and today's seed. */
export const currentModeWeekDay = (now: Date): ModeWeekDay => modeWeekDay(currentModeWeek(now), easternDay(now));

/** The week that closed most recently. */
export function previousModeWeek(now: Date): ModeWeek {
  return currentModeWeek(new Date(currentModeWeek(now).startsAt.getTime() - 1));
}

/** A week from its id, or null if the id isn't a Thursday's date. */
export function modeWeekById(id: string): ModeWeek | null {
  const m = ID.exec(id);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  if (d.getUTCDay() !== THURSDAY || pad(d.getUTCDate()) !== m[3]) return null;
  return weekOf(t);
}

/** Whether a day ("2026-12-05") falls inside a week. */
export function dayInWeek(week: ModeWeek, day: string): boolean {
  if (!ID.test(day)) return false;
  const t = Date.parse(`${day}T17:00:00Z`);
  return t >= week.startsAt.getTime() && t < week.endsAt.getTime();
}

/** What a mode page's ?week= opens: today's run of this week, if the week is for that mode. */
export function openModeWeek(mode: string, weekId: string | null, now: Date): ModeWeekDay | null {
  if (!weekId) return null;
  const today = currentModeWeekDay(now);
  return today.id === weekId && today.mode === mode ? today : null;
}

/** Whether a saved game is a fair try at a day: that day's mode and pool, finished after the try started, not long after the day ended. */
export function countsForDay(
  run: ModeWeekDay,
  game: { mode: string; category: string; played_at: string },
  startedAt: string,
): boolean {
  const played = Date.parse(game.played_at);
  const dayEnds = Date.parse(`${run.day}T17:00:00Z`) + 12 * 3_600_000; // past midnight Eastern either season
  return (
    game.mode === run.mode &&
    game.category === run.pool &&
    played >= Date.parse(startedAt) &&
    played < dayEnds + 6 * 3_600_000 // a try started before midnight may finish just after it
  );
}

/** The first week whose days each have their own board, paid the next day (before: one board, paid at the week's end). */
export const MODE_WEEK_DAILY_FROM = "2026-12-31";

/** How many tries a player may make at a day (each its own draw from the pool; the best one counts). */
export const MODE_WEEK_TRIES_PER_DAY = 30;

/** Whether a week's days are each paid on their own (from MODE_WEEK_DAILY_FROM on). */
export const paysDaily = (weekId: string): boolean => weekId >= MODE_WEEK_DAILY_FROM;

/** The Eastern day before a day ("2026-12-31" → "2026-12-30"). */
export function dayBefore(day: string): string {
  const m = ID.exec(day);
  if (!m) throw new Error(`not a day: ${day}`);
  return dateOf(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - DAY_MS));
}

/** When an Eastern day ends: the next midnight Eastern. */
export function dayEndsAt(day: string): Date {
  const m = ID.exec(day);
  if (!m) throw new Error(`not a day: ${day}`);
  const next = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + DAY_MS);
  return new Date(easternMidnight(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate()));
}

/** The week a day falls in. */
export const modeWeekOfDay = (day: string): ModeWeek => currentModeWeek(new Date(`${day}T17:00:00Z`));
