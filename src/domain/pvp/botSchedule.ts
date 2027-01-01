/**
 * How much the AI GMs play in a day, and when. Every game is a real draft
 * and series, saved and rated like anyone's; this only decides how many
 * should have been played by a given moment, so the bot tick can play
 * whatever is due, catching up if it missed a while.
 *
 * Over an Eastern day: BOT_SOLO_PER_DAY games against the CPU (Standard and
 * every alternative mode) and BOT_DUELS_PER_DAY games against each other
 * online (each saves a game for both sides). More in the evening, few
 * overnight, like the people who play.
 */
import { botRoll, BOTS, type Bot } from "./bots";
import { dayStartUtc } from "@/domain/progression/missions";
import { GAME_MODES, LIVE_ONLY_MODES, type GameModeId } from "@/domain/modes/modes";

// Kept small: every game is Supabase rows and GitHub Actions time (CLAUDE.md "Free-plan limits").
export const BOT_SOLO_PER_DAY = 50;
export const BOT_DUELS_PER_DAY = 12;
/** Most games one pass plays, so it stays within its time. */
export const BOT_MAX_SOLO_PER_PASS = 3;
/** Most bot-vs-bot games going at once (each moves along with every pass). */
export const BOT_MAX_LIVE_DUELS = 3;
/** Share of solo games and duels that are Standard, the main game. */
export const BOT_STANDARD_SHARE = 0.4;

/**
 * Bot passes a day: cron-job.org starts one every 59 minutes (CLAUDE.md, "What starts the bots"). The chances of
 * what a pass does (errands, puzzles, Franchise shopping) are per pass, so they read this to keep a day's total.
 * Every pass is a burst of database requests, and the free plan caps the log lines those make.
 */
export const BOT_PASSES_PER_DAY = 24;

/**
 * The 1v1 modes bots play each other in, and open for people to join: every
 * head-to-head mode on offer that plays turn by turn (no people to hide
 * Mystery's players from). Falling Price and Bidding War are live only
 * online, which bots, moving once a pass (about hourly), can't play.
 */
export const BOT_DUEL_MODES: GameModeId[] = GAME_MODES.filter(
  (m) => m.available && !LIVE_ONLY_MODES.includes(m.id),
).map((m) => m.id);

/** How busy each Eastern hour is, midnight first (relative weights). */
const HOUR_WEIGHTS = [3, 2, 1.5, 1, 1, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5, 5, 5, 5.5, 6, 7, 7.5, 7.5, 7, 6, 4.5];
const TOTAL = HOUR_WEIGHTS.reduce((s, w) => s + w, 0);

/** Share of a day's games due by `minutes` past Eastern midnight (0–1440). */
export function dayShareBy(minutes: number): number {
  const m = Math.max(0, Math.min(1440, minutes));
  const hour = Math.floor(m / 60);
  let sum = 0;
  for (let h = 0; h < hour; h++) sum += HOUR_WEIGHTS[h];
  if (hour < 24) sum += HOUR_WEIGHTS[hour] * ((m - hour * 60) / 60);
  return sum / TOTAL;
}

export const soloDueBy = (minutes: number) => Math.floor(BOT_SOLO_PER_DAY * dayShareBy(minutes));
export const duelsDueBy = (minutes: number) => Math.floor(BOT_DUELS_PER_DAY * dayShareBy(minutes));

const EASTERN = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** The Eastern day of `now`, minutes past its midnight, and when that midnight was. */
export function easternClock(now: number): { day: string; minutes: number; midnight: number } {
  const p = Object.fromEntries(EASTERN.formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  const secs = (Number(p.hour) % 24) * 3600 + Number(p.minute) * 60 + Number(p.second);
  // Read from the calendar day, not "now less the wall-clock time": on the days the clocks
  // change, the day's length so far isn't its wall-clock time.
  const midnight = dayStartUtc(new Date(now)).getTime();
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: secs / 60, midnight };
}

/** Some bots grind more than others (stable per bot, 0.5–2). */
const appetite = (bot: Bot) => 0.5 + 1.5 * botRoll(bot.id, "appetite");

/**
 * Who plays a day's `slot`th game: any bot, the two online ones three times
 * as likely, the grinders more than the rest. `exclude` keeps a duel's two
 * sides different.
 */
export function botForSlot(day: string, slot: string | number, online: Bot[], exclude?: Bot): Bot {
  const onlineIds = new Set(online.map((b) => b.id));
  const pool = BOTS.filter((b) => b.id !== exclude?.id).map((b) => ({
    bot: b,
    weight: appetite(b) * (onlineIds.has(b.id) ? 3 : 1),
  }));
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let at = botRoll("slot-bot", day, slot, exclude?.id ?? "") * total;
  for (const p of pool) {
    at -= p.weight;
    if (at < 0) return p.bot;
  }
  return pool[pool.length - 1].bot;
}

/** The mode of a day's `slot`th game: Standard BOT_STANDARD_SHARE of the time, otherwise one of `others`. */
export function modeForSlot<M extends string>(
  day: string,
  slot: string | number,
  others: readonly M[],
): M | "standard" {
  if (botRoll("slot-standard", day, slot) < BOT_STANDARD_SHARE) return "standard";
  const rest = others.filter((m) => m !== "standard");
  return rest[Math.floor(botRoll("slot-mode", day, slot) * rest.length)];
}
