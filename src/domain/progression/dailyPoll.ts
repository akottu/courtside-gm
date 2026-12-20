/**
 * The daily poll on the home page: "Which mode do you like better?", two
 * modes a day, the same pair for everyone. People vote once per poll (by
 * account, or by browser when signed out) and it's final; votes are stored
 * in poll_votes.
 *
 * The bots vote too, once each like anyone: each of the ten casts its vote
 * at its own moment of the day, and by midnight they've split exactly 5–5,
 * so only people decide which way the poll goes. (Bots' votes are counted,
 * not stored.) A vote can't be changed. The admin page shows people's votes
 * alone.
 */

import { BOT_IDS } from "@/domain/pvp/bots";

/** Modes the poll draws from: every mode on New game (The Cut is "cut"). */
export const POLL_MODES = [
  "standard",
  "blacktop",
  "full-gm",
  "deficit",
  "mystery",
  "nomination",
  "sunk-cost",
  "xfactor",
  "gauntlet",
  "playoff-run",
  "cut",
  "second-price",
  "give-and-take",
  "luxury-tax",
  "steal",
  "bidding-war",
  "sealed-list",
  "package-deal",
  "falling-price",
  "downhill",
  "one-man-show",
  "snake-draft",
  "locker-room",
  "pick-auction",
  "stock-market",
  "cinderella",
  "survivor",
  "perfect-team",
  "higher-lower",
  "beat-the-number",
  "rescue-job",
  "read-the-room",
  "tag-team",
] as const;
/**
 * Modes that took another's place in the list: on the days before `from` the
 * old mode keeps its place, so a poll already voted on keeps its pair.
 */
const REPLACED = [
  { mode: "give-and-take", old: "open-book", from: "2026-12-20" },
  { mode: "locker-room", old: "mulligan", from: "2026-12-21" },
] as const;
type RetiredPollMode = (typeof REPLACED)[number]["old"];
export type PollMode = (typeof POLL_MODES)[number] | RetiredPollMode;

/**
 * Modes added after the poll went live, and the first day they can come up.
 * A day's pair can't change once people have voted on it.
 */
const ADDED: Partial<Record<(typeof POLL_MODES)[number], string>> = {
  downhill: "2026-11-27",
  "give-and-take": "2026-12-11",
  "luxury-tax": "2026-12-11",
  steal: "2026-12-11",
  "bidding-war": "2026-12-11",
  "one-man-show": "2026-12-11",
  "snake-draft": "2026-12-11",
  "locker-room": "2026-12-11",
  "pick-auction": "2026-12-11",
  "stock-market": "2026-12-11",
  cinderella: "2026-12-11",
  survivor: "2026-12-11",
  "perfect-team": "2026-12-11",
  "higher-lower": "2026-12-11",
  "beat-the-number": "2026-12-11",
  "rescue-job": "2026-12-11",
  "read-the-room": "2026-12-11",
  "tag-team": "2026-12-11",
};

export interface DailyPoll {
  /** The poll's key: its Eastern day, like "2026-11-26". */
  id: string;
  question: string;
  options: [PollMode, PollMode];
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Today in Eastern time, like "2026-11-26". */
export function pollDay(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

/** The poll for a day: two different modes, seeded by the day. */
export function pollFor(day: string): DailyPoll {
  const modes = POLL_MODES.filter((m) => !ADDED[m] || (ADDED[m] as string) <= day);
  const n = modes.length;
  const h = hash(`poll:${day}`);
  const a = h % n;
  const b = (a + 1 + ((h >>> 8) % (n - 1))) % n;
  const asOf = (m: PollMode): PollMode => REPLACED.find((r) => r.mode === m && day < r.from)?.old ?? m;
  return { id: day, question: "Which mode do you like better?", options: [asOf(modes[a]), asOf(modes[b])] };
}

/** How many bots vote on a day's poll by midnight: every bot account, once (an even number). */
export function botVotes(): number {
  return BOT_IDS.length - (BOT_IDS.length % 2);
}

/** How far through its Eastern day `now` is, 0 to 1. */
export function dayFraction(now = new Date()): number {
  const [h, m, sec] = now
    .toLocaleTimeString("en-GB", { timeZone: "America/New_York", hour12: false })
    .split(":")
    .map(Number);
  return Math.min(1, Math.max(0, ((h % 24) * 3600 + m * 60 + sec) / 86400));
}

/**
 * The bots' votes so far. Each bot votes once, at its own seeded moment of
 * the day (between 7 AM and 11 PM Eastern); the day's shuffle gives half of
 * them to each side, so it ends exactly 5–5 however the day went.
 */
export function botCounts(day: string, fraction: number): [number, number] {
  const voters = BOT_IDS.slice(0, botVotes())
    .map((id) => ({ id, order: hash(`poll-side:${day}:${id}`) }))
    .sort((x, y) => x.order - y.order || (x.id < y.id ? -1 : 1));
  const counts: [number, number] = [0, 0];
  voters.forEach((v, i) => {
    const at = 7 / 24 + ((hash(`poll-at:${day}:${v.id}`) % 10000) / 10000) * (16 / 24);
    if (fraction >= at) counts[i < voters.length / 2 ? 0 : 1]++;
  });
  return counts;
}

/** The counts shown: people's votes plus the bots' so far. */
export function shownCounts(day: string, people: [number, number], fraction = dayFraction()): [number, number] {
  const [a, b] = botCounts(day, fraction);
  return [people[0] + a, people[1] + b];
}

/** Poll modes a bot can host as an open online 1v1 (Mystery's hidden players stay out). */
export const HOSTABLE_POLL_MODES: readonly PollMode[] = [
  "standard",
  "blacktop",
  "full-gm",
  "deficit",
  "nomination",
  "sunk-cost",
  "xfactor",
];
/** Poll modes that are group lobbies, which are always open online. */
export const LOBBY_POLL_MODES: readonly PollMode[] = ["cut"];
