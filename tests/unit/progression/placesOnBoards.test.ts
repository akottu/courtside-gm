/**
 * Action: New game shows the player's place next to each mode's rating
 * ("1953 (1st)"): placesOnBoards (src/domain/progression/ratingPay.ts) and ordinal (src/domain/ordinal.ts)
 * place them on every board they're rated in, as the boards themselves do.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activeSince,
  placesOnBoards,
  RATING_BOARD_MIN_GAMES,
  type RatingStanding,
} from "@/domain/progression/ratingPay";
import { ordinal } from "@/domain/ordinal";

const NOW = new Date("2026-12-10T12:00:00Z");
const RECENT = new Date(NOW.getTime() - 3_600_000).toISOString();
const STALE = new Date(activeSince(NOW).getTime() - 3_600_000).toISOString();
const row = (user_id: string, format: string, rating: number, over: Partial<RatingStanding> = {}): RatingStanding => ({
  user_id,
  format,
  rating,
  wins: RATING_BOARD_MIN_GAMES,
  losses: 0,
  updated_at: RECENT,
  ...over,
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("the player's place on each board they're rated in, counting only that board's players", () => {
  const mine = [row("me", "blacktop", 1953), row("me", "standard", 1761)];
  const all = [
    ...mine,
    row("a", "blacktop", 1500),
    row("b", "standard", 1800),
    row("c", "standard", 1900),
    row("d", "mystery", 2500),
  ];
  assert.deepEqual(placesOnBoards(mine, all, NOW), { blacktop: 1, standard: 3 });
});

test("places read as ordinals: 1st, 2nd, 3rd, 4th, 11th to 13th, 21st, 112th", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 112].map(ordinal), [
    "1st",
    "2nd",
    "3rd",
    "4th",
    "11th",
    "12th",
    "13th",
    "21st",
    "22nd",
    "23rd",
    "101st",
    "112th",
  ]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("too few games, or none lately, and the player isn't on that board (null)", () => {
  const mine = [
    row("me", "deficit", 1192, { wins: RATING_BOARD_MIN_GAMES - 1 }),
    row("me", "steal", 1339, { updated_at: STALE }),
  ];
  assert.deepEqual(placesOnBoards(mine, mine, NOW), { deficit: null, steal: null });
});

test("players above who are short of games or inactive don't push the player down", () => {
  const mine = [row("me", "blacktop", 1500)];
  const all = [...mine, row("a", "blacktop", 1900, { wins: 0 }), row("b", "blacktop", 1800, { updated_at: STALE })];
  assert.deepEqual(placesOnBoards(mine, all, NOW), { blacktop: 1 });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no ratings of the player's own places nothing", () => {
  assert.deepEqual(placesOnBoards([], [row("a", "blacktop", 1500)], NOW), {});
});
