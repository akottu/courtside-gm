/**
 * The bot accounts. They're ordinary profiles (db/seed/bots.sql)
 * that play like people: two of them are "online" at
 * a time, a different pair every 90 minutes, and only the online pair does
 * anything new — joins lobbies and open games, opens games of its own in the
 * alternative modes, plays its Gauntlet runs and sealed lists (src/server/botTick).
 * A game a bot is already in keeps going while it's offline: it answers each
 * move as soon as the other side makes one.
 *
 * Everything here is deterministic in time, so every server agrees on who's
 * online and when each bot means to act, with nothing stored.
 */
import type { CpuDifficulty } from "@/domain/cpu/cpu";

export interface Bot {
  id: string;
  name: string;
  /** How well it drafts (the CPU tiers). */
  skill: CpuDifficulty;
}

/**
 * From Rookie to Hall of Fame, so some are easy to beat and some aren't. Each
 * plays CPUs near its own level, so its ratings settle where its skill is.
 */
export const BOTS: Bot[] = [
  { id: "b0100000-0000-0000-0000-000000000001", name: "marcusr", skill: "superstar" },
  { id: "b0100000-0000-0000-0000-000000000002", name: "jalenw", skill: "all-star" },
  { id: "b0100000-0000-0000-0000-000000000003", name: "tylerb", skill: "starter" },
  { id: "b0100000-0000-0000-0000-000000000004", name: "noahk", skill: "all-star" },
  { id: "b0100000-0000-0000-0000-000000000005", name: "devonj", skill: "rookie" },
  { id: "b0100000-0000-0000-0000-000000000006", name: "isaiahp", skill: "superstar" },
  { id: "b0100000-0000-0000-0000-000000000007", name: "coltonm", skill: "pro" },
  { id: "b0100000-0000-0000-0000-000000000008", name: "andrer", skill: "starter" },
  { id: "b0100000-0000-0000-0000-000000000009", name: "gabeh", skill: "pro" },
  { id: "b0100000-0000-0000-0000-000000000010", name: "treyd", skill: "hall-of-fame" },
];

export const BOT_IDS = BOTS.map((b) => b.id);
const byId = new Map(BOTS.map((b) => [b.id, b]));

export const isBot = (id: string | null | undefined): boolean => Boolean(id && byId.has(id));
export const botOf = (id: string): Bot | undefined => byId.get(id);

/** How long a pair stays online. */
export const BOT_WINDOW_MS = 90 * 60 * 1000;

/** A stable number in [0, 1) for a set of keys (FNV-1a). */
export function botRoll(...keys: (string | number)[]): number {
  let h = 0x811c9dc5;
  for (const ch of keys.join("|")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // One more mix so nearby keys spread out.
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

export interface BotWindow {
  index: number;
  start: number;
  end: number;
}

export function botWindow(now = Date.now()): BotWindow {
  const index = Math.floor(now / BOT_WINDOW_MS);
  return { index, start: index * BOT_WINDOW_MS, end: (index + 1) * BOT_WINDOW_MS };
}

const PAIRS: [number, number][] = BOTS.flatMap((_, i) =>
  BOTS.slice(i + 1).map((__, k) => [i, i + 1 + k] as [number, number]),
);

function pairFor(index: number): [number, number] {
  return PAIRS[Math.floor(botRoll("pair", index) * PAIRS.length)];
}

/** The two bots online in a window: a random pair, never the same pair twice running. */
export function onlineBots(now = Date.now()): Bot[] {
  const { index } = botWindow(now);
  let pair = pairFor(index);
  const prev = pairFor(index - 1);
  if (pair[0] === prev[0] && pair[1] === prev[1]) pair = PAIRS[(PAIRS.indexOf(pair) + 1) % PAIRS.length];
  return [BOTS[pair[0]], BOTS[pair[1]]];
}

/**
 * When in the current window a bot means to do something (keyed by what
 * it is), or null if it's sitting this one out. `chance` is how likely it is
 * to do it at all this window; `within` is how much of the window it spreads
 * over, so a pair doesn't do everything the moment it comes online.
 */
export function botPlan(bot: Bot, what: string, chance = 1, within = 0.9, now = Date.now()): number | null {
  const w = botWindow(now);
  if (botRoll(bot.id, what, w.index, "go") >= chance) return null;
  return w.start + botRoll(bot.id, what, w.index, "at") * within * BOT_WINDOW_MS;
}

/** True once a bot's planned moment for `what` has come this window. */
export const botDue = (bot: Bot, what: string, chance = 1, within = 0.9, now = Date.now()) => {
  const at = botPlan(bot, what, chance, within, now);
  return at !== null && now >= at;
};
