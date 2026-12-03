/**
 * Mode of the Week: one alternative mode against the CPU, with one pool, one
 * CPU level and one seeded draft that everyone plays. Each player's first try
 * is the one that's ranked (replays are practice); the top 5 are paid when
 * the week closes. It's free to play even if the mode is still locked.
 *
 * A week runs from Thursday 12:00 AM Eastern (Wednesday night) to the next.
 * Its id is that Thursday's date ("2026-12-03"). The mode rotates through
 * MODE_WEEK_MODES in order; the pool and CPU level are drawn from the id.
 */
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { getPool } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import type { GameMode } from "@/domain/modes/modeRecord";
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
 * The pools a week can use: big, well-known ones, written out so adding a pool
 * to the game never changes a week already under way. Each mode uses the ones
 * big enough for it.
 */
export const MODE_WEEK_POOLS = [
  ...["modern-day", "highlight-reel", "trash-talkers", "athletic-freaks", "two-way", "floor-raisers"],
  ...["all-stars", "hall-of-fame", "nba-75", "team-usa", "international", "mvps", "all-nba", "all-defense"],
  ...["champions", "no-rings", "dynasty", "2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars"],
  ...["1980s-stars", "1970s-stars", "jordan-era", "spacing-era", "showtime-era", "physical-era"],
  ...["espn-100", "slam-75", "sharpshooters", "defenders", "number-one-picks"],
];

export interface ModeWeek {
  /** The Thursday it starts, Eastern ("2026-12-03"). */
  id: string;
  mode: GameMode;
  pool: string;
  cpu: CpuTier;
  /** The draft's seed: the same for everyone. */
  seed: string;
  startsAt: Date;
  endsAt: Date;
}

const ID = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n: number) => String(n).padStart(2, "0");

/** The week that starts on a Thursday (as a UTC calendar date). */
function weekOf(thursdayUtc: number): ModeWeek {
  const t = new Date(thursdayUtc);
  const next = new Date(thursdayUtc + WEEK_MS);
  const id = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  // Weeks since 1970 (a Thursday), so the rotation never resets.
  const n = Math.round(thursdayUtc / WEEK_MS);
  const mode = MODE_WEEK_MODES[((n % MODE_WEEK_MODES.length) + MODE_WEEK_MODES.length) % MODE_WEEK_MODES.length];
  const seed = `mode-week-${id}`;
  const fits = MODE_WEEK_POOLS.filter((p) => getPool(p).length >= poolPlayersNeeded(mode));
  const { pool, cpu } = withSeed(`${seed}:setup`, () => ({
    pool: fits[Math.floor(random("mode-week-pool") * fits.length)],
    cpu: CPU_TIER_IDS[Math.floor(random("mode-week-cpu") * CPU_TIER_IDS.length)],
  }));
  return {
    id,
    mode,
    pool,
    cpu,
    seed,
    startsAt: new Date(easternMidnight(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())),
    endsAt: new Date(easternMidnight(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate())),
  };
}

/** The week under way at `now`. */
export function currentModeWeek(now: Date): ModeWeek {
  const e = eastern(now.getTime());
  const back = (e.weekday - THURSDAY + 7) % 7;
  return weekOf(Date.UTC(e.y, e.m, e.d) - back * DAY_MS);
}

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

/** The week a mode page's ?week= opens: this week's, if it's for that mode. */
export function openModeWeek(mode: string, weekId: string | null, now: Date): ModeWeek | null {
  if (!weekId) return null;
  const week = currentModeWeek(now);
  return week.id === weekId && week.mode === mode ? week : null;
}

/** Whether a saved game is a fair try at a week: its mode and pool, finished after the try started, before it closed. */
export function countsForWeek(
  week: ModeWeek,
  game: { mode: string; category: string; played_at: string },
  startedAt: string,
): boolean {
  const played = Date.parse(game.played_at);
  return (
    game.mode === week.mode &&
    game.category === week.pool &&
    played >= Date.parse(startedAt) &&
    played < week.endsAt.getTime() + 6 * 3_600_000 // a try started before the close may finish just after it
  );
}
