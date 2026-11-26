/**
 * The daily poll on the home page: "Which mode do you like better?", two
 * modes a day, the same pair for everyone. People vote once per poll (by
 * account, or by browser when signed out); votes are stored in poll_votes.
 *
 * Bots vote too, so a quiet day still shows a crowd, but they always split
 * evenly: only people move the percentages. The admin page shows people's
 * votes alone.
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

/** How many bots voted on a day's poll, half each way (always even). */
export function botVotes(day: string): number {
  return 2 * (4 + (hash(`poll-bots:${day}`) % 6));
}

/** The counts shown: people's votes plus the bots' even split. */
export function shownCounts(day: string, people: [number, number]): [number, number] {
  const half = botVotes(day) / 2;
  return [people[0] + half, people[1] + half];
}
