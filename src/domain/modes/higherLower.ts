/**
 * Higher or Lower: one player's rating is shown, guess whether the next one's
 * is higher or lower. Right, and he becomes the one shown; wrong, and the run
 * is over. The longer the run, the closer the ratings get.
 *
 * A run is a seeded sequence: today's run (`hl-<day>`) is the same for
 * everyone; an endless run gets a fresh seed each time.
 */
import { allPoolIds, getPoolEntries } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";
import { poolEntryToPlayer, type Player } from "@/domain/types";
/** How many players a run is drawn out to; no one gets close. */
export const HL_RUN_LENGTH = 200;

export type Guess = "higher" | "lower";

/** The gap in rating the next player is drawn from, by how long the run is: it narrows as you go. */
export function gapFor(streak: number): { min: number; max: number } {
  if (streak < 3) return { min: 6, max: 20 };
  if (streak < 8) return { min: 3, max: 10 };
  if (streak < 15) return { min: 2, max: 6 };
  return { min: 1, max: 4 };
}

/** A season version's key: the same player in another season is another card. */
export const versionKey = (p: Pick<Player, "id" | "season">) => `${p.id}:${p.season ?? ""}`;

/** A player has to be in at least this many pools to be in a run: known names, not deep cuts. */
export const HL_MIN_POOLS = 4;

/**
 * Every real season version (2013 LeBron and 2005 LeBron are two cards), each
 * with that season's team, position and rating, of every player in at least
 * HL_MIN_POOLS pools. Celebrities, movie characters and never-played picks have
 * no season, so aren't in it. Sorted, so a seed gives the same run whatever
 * order the pools load in.
 */
export function seasonVersions(): Player[] {
  const byKey = new Map<string, Player>();
  const poolsOf = new Map<number, Set<string>>();
  for (const pool of allPoolIds())
    for (const entry of getPoolEntries(pool)) {
      poolsOf.set(entry.playerId, (poolsOf.get(entry.playerId) ?? new Set()).add(pool));
      if (!entry.season) continue;
      const p = poolEntryToPlayer(entry);
      if (!byKey.has(versionKey(p))) byKey.set(versionKey(p), p);
    }
  return Array.from(byKey.values())
    .filter((p) => (poolsOf.get(p.id)?.size ?? 0) >= HL_MIN_POOLS)
    .sort((a, b) => a.id - b.id || (a.season ?? 0) - (b.season ?? 0));
}
let versions: Player[] | null = null;
const PLAYERS = () => (versions ??= seasonVersions());

/**
 * A run's cards, in order: each next one a season version never seen earlier in
 * the run, never the same player as the one before, never the same rating, and
 * his gap from the one before inside that point in the run's window (wider if
 * nobody fits).
 */
export function higherLowerRun(seed: string, players: Player[] = PLAYERS(), length = HL_RUN_LENGTH): Player[] {
  return withSeed(seed, () => {
    const pick = (from: Player[]) => from[Math.floor(random("hl") * from.length)];
    const run: Player[] = [pick(players)];
    const used = new Set([versionKey(run[0])]);
    while (run.length < Math.min(length, players.length)) {
      const prev = run[run.length - 1];
      const { min, max } = gapFor(run.length - 1);
      const open = players.filter((p) => !used.has(versionKey(p)) && p.id !== prev.id && p.rating !== prev.rating);
      if (open.length === 0) break;
      let fits: Player[] = [];
      for (let widen = 0; fits.length === 0 && widen <= 100; widen += 2) {
        fits = open.filter((p) => {
          const gap = Math.abs(p.rating - prev.rating);
          return gap >= Math.max(1, min - widen) && gap <= max + widen;
        });
      }
      const next = pick(fits.length > 0 ? fits : open);
      run.push(next);
      used.add(versionKey(next));
    }
    return run;
  });
}

/** Whether a guess about `next` against `shown` is right. */
export function isRight(shown: Player, next: Player, guess: Guess): boolean {
  return guess === "higher" ? next.rating > shown.rating : next.rating < shown.rating;
}

/** The seed for a day's run (the same for everyone). */
export const dailyRunSeed = (day: string) => `hl-${day}`;

/**
 * Whether a finished run counts toward the player's best. Only saved runs count:
 * every endless run, and the first try at the day's run. When the server has
 * answered, its `counted` decides (it knows about tries in other browsers);
 * otherwise a day's run counts only if this browser hadn't finished it already.
 */
export function countsTowardBest(daily: boolean, finishedHereBefore: boolean, serverCounted: boolean | null): boolean {
  if (serverCounted !== null) return serverCounted;
  return !daily || !finishedHereBefore;
}

/** A share line: the streak, and a 🟩 per right guess then 🟥 for the miss (capped so it fits). */
export function shareLine(streak: number, daily: boolean, day: string): string {
  const shown = Math.min(streak, 20);
  const squares = "🟩".repeat(shown) + (streak > shown ? "…" : "") + "🟥";
  return `Courtside GM · Higher or Lower${daily ? ` · ${day}` : ""}\nStreak: ${streak}\n${squares}`;
}

/** What a run's seeds look like: a day's (`hl-2026-12-03`) or an endless run's (`hl-x-<letters/digits>`). */
const SEED = /^hl-(\d{4}-\d{2}-\d{2}|x-[a-z0-9]{6,32})$/;
export const isRunSeed = (seed: string) => SEED.test(seed);
/** A fresh endless run's seed, from a random number the caller supplies. */
export const endlessSeed = (r: number) =>
  `hl-x-${Math.floor(r * 36 ** 8)
    .toString(36)
    .padStart(8, "0")}`;

/**
 * Replays a finished run: the streak is the guesses right before the first
 * wrong one. A finished run ends on a wrong guess, or right at the end of the
 * run. Null if the guesses go on after a miss or past the end.
 */
export function replayRun(seed: string, guesses: Guess[]): { streak: number } | null {
  const run = higherLowerRun(seed);
  let streak = 0;
  for (let i = 0; i < guesses.length; i++) {
    if (i + 1 >= run.length) return null;
    if (isRight(run[i], run[i + 1], guesses[i])) streak++;
    else return i === guesses.length - 1 ? { streak } : null;
  }
  return streak === run.length - 1 ? { streak } : null;
}
