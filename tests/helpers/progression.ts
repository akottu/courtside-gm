/**
 * Starting-state builders for progression tests (coins, missions, pool
 * unlocks, achievements, rating pay, profile stats): saved games with their
 * own ids, real players picked by a rule, period keys, a frozen clock.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import playersData from "@/content/players.json";
import type { GameRecord } from "@/domain/gameRecord";
import type { AchievementEvent } from "@/domain/progression/achievements";
import type { Mission } from "@/domain/progression/missions";
import type { RatingStanding } from "@/domain/progression/ratingPay";
import type { Player } from "@/domain/types";

export const PLAYERS = playersData as Player[];

/** Runs `fn` with the clock frozen at `iso`, for functions that still read `new Date()` themselves. */
export function atClock<T>(iso: string, fn: () => T): T {
  mock.timers.enable({ apis: ["Date"], now: new Date(iso) });
  try {
    return fn();
  } finally {
    mock.timers.reset();
  }
}

let seconds = 0;
/**
 * A saved game with a fresh id: a won CPU game in hall-of-fame, both teams
 * rated 80, played around noon Eastern on 2026-12-01 (so its UTC and Eastern
 * days agree). Each call gets a later second, so games keep their build order.
 */
export function savedGame(extra: Partial<GameRecord> = {}): GameRecord {
  seconds = (seconds + 1) % 3600;
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return {
    id: randomUUID(),
    user_id: randomUUID(),
    category: "hall-of-fame",
    user_roster: [],
    cpu_roster: [],
    user_avg_rating: 80,
    cpu_avg_rating: 80,
    series_result: "4-2",
    user_won: true,
    draft_history: [],
    series_log: [],
    recap_text: null,
    recap_source: null,
    challenge_week: null,
    mode: "cpu",
    played_at: `2026-12-01T17:${mm}:${ss}Z`,
    ...extra,
  };
}

/** `n` won games. */
export const wonGames = (n: number, extra: Partial<GameRecord> = {}) =>
  Array.from({ length: n }, () => savedGame({ ...extra, user_won: true }));
/** `n` lost games. */
export const lostGames = (n: number, extra: Partial<GameRecord> = {}) =>
  Array.from({ length: n }, () => savedGame({ ...extra, user_won: false }));

const DAY_MS = 86_400_000;
/** `count` day keys ("2026-12-01") from `from`. */
export function dayKeys(from: string, count: number): string[] {
  const start = Date.parse(`${from}T12:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(start + i * DAY_MS).toISOString().slice(0, 10));
}
/** The week key the missions use for a Monday ("2026-12-07" → "2026-W12-07"). */
export const weekKeyOf = (monday: string) => `${monday.slice(0, 4)}-W${monday.slice(5, 7)}-${monday.slice(8, 10)}`;
/** `count` week keys, one per Monday from `fromMonday`. */
export function weekKeys(fromMonday: string, count: number): string[] {
  return dayKeys(fromMonday, count * 7)
    .filter((_, i) => i % 7 === 0)
    .map(weekKeyOf);
}
/** `count` month keys ("2027-01") from January of `fromYear`. */
export function monthKeys(fromYear: number, count: number): string[] {
  return Array.from(
    { length: count },
    (_, i) => `${fromYear + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
  );
}

/** A mission by id, found in the first period (of `keys`) that draws it. */
export function drawnMission(draw: (key: string) => Mission[], keys: string[], id: string): Mission {
  for (const k of keys) {
    const m = draw(k).find((x) => x.id === id);
    if (m) return m;
  }
  throw new Error(`mission ${id} not drawn in any period searched`);
}

/** The first `n` real player ids matching `pred`, failing loudly if the content has too few. */
export function playerIds(n: number, pred: (p: Player) => boolean, exclude: number[] = []): number[] {
  const ids = PLAYERS.filter((p) => pred(p) && !exclude.includes(p.id))
    .slice(0, n)
    .map((p) => p.id);
  assert.equal(ids.length, n, "not enough players in players.json for this fixture");
  return ids;
}

const SLOTS = ["PG", "SG", "SF", "PF", "C"];
/**
 * A finished series as an achievement event: real players on the user's
 * roster, one [user, opponent] score per game. Won when the user took 4 games.
 */
export function seriesEvent(
  at: string,
  rosterIds: number[],
  scores: [number, number][],
  extra: Partial<GameRecord> = {},
): AchievementEvent {
  const roster = rosterIds.map((pid, i) => {
    const p = PLAYERS.find((x) => x.id === pid);
    assert.ok(p, `no player ${pid}`);
    return {
      player_id: pid,
      name: p.name,
      rating: p.rating,
      position_assigned: SLOTS[i],
      bid_amount: 5,
      effective_rating: p.rating,
      team: p.teams[0],
      number: p.number,
    };
  });
  const userWins = scores.filter(([a, b]) => a > b).length;
  const otherWins = scores.length - userWins;
  const game = savedGame({
    user_roster: roster,
    user_avg_rating: 90,
    cpu_avg_rating: 88,
    series_result: `${Math.max(userWins, otherWins)}-${Math.min(userWins, otherWins)}`,
    user_won: userWins === 4,
    series_log: scores.map(([a, b], i) => ({
      game: i + 1,
      user_score: a,
      cpu_score: b,
      user_win: a > b,
      user_home_court: true,
    })),
    played_at: at,
    ...extra,
  });
  return { kind: "game", at, game };
}

/** A rating-board row: `games` rated games split evenly, last moved at `at`. */
export function standing(
  format: string,
  rating: number,
  at: string,
  games = 10,
  userId: string = randomUUID(),
): RatingStanding {
  return {
    user_id: userId,
    format,
    rating,
    wins: Math.ceil(games / 2),
    losses: Math.floor(games / 2),
    updated_at: at,
  };
}
