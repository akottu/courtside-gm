/**
 * The daily poll on the home page: "Which mode do you like better?", two
 * modes a day, the same pair for everyone. People vote once per poll (by
 * account, or by browser when signed out) and it's final; votes are stored
 * in poll_votes.
 *
 * Bots vote too, so a quiet day still shows a crowd: their votes trickle in
 * through the day and even out to exactly half each by midnight, so only
 * people decide the final split. A vote can't be changed. The admin page
 * shows people's votes alone.
 */

/** Modes the poll draws from: Standard and every alternative mode. */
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
  "sealed-list",
  "package-deal",
  "falling-price",
  "downhill",
] as const;
export type PollMode = (typeof POLL_MODES)[number];

/**
 * Modes added after the poll went live, and the first day they can come up.
 * A day's pair can't change once people have voted on it.
 */
const ADDED: Partial<Record<PollMode, string>> = { downhill: "2026-11-27" };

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
  return { id: day, question: "Which mode do you like better?", options: [modes[a], modes[b]] };
}

/** How many bots vote on a day's poll by midnight (always even). */
export function botVotes(day: string): number {
  return 2 * (10 + (hash(`poll-bots:${day}`) % 15));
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
 * The bots' votes so far: they trickle in through the day, leaning one way
 * early (a seeded lean of up to 30%) and evening out to exactly half each
 * by midnight. Neither side's count ever goes down as the day goes on.
 */
export function botCounts(day: string, fraction: number): [number, number] {
  const total = botVotes(day);
  const t = Math.min(1, Math.max(0, fraction));
  const lean = ((hash(`poll-lean:${day}`) % 61) - 30) / 100; // -0.30 to +0.30
  // Each side's running total is its own rising curve: (½ ± lean)·t ∓ lean·t².
  const a = Math.floor(total * ((0.5 + lean) * t - lean * t * t) + 1e-9);
  const b = Math.floor(total * ((0.5 - lean) * t + lean * t * t) + 1e-9);
  return [a, b];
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
export const LOBBY_POLL_MODES: readonly PollMode[] = ["cut", "playoff-run"];
