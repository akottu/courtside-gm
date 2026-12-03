// Where a player stands on a mode's rating board when they aren't in its top
// five (placeOnBoard; src/domain/progression/ratingPay.ts): their place among
// the qualified, active ratings, or what still keeps them off it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { placeOnBoard, RATING_BOARD_MIN_GAMES, type RatingStanding } from "@/domain/progression/ratingPay";

const NOW = new Date("2026-12-03T12:00:00Z");
const recent = "2026-12-02T12:00:00Z";
const row = (id: string, rating: number, games = 10, updated_at = recent): RatingStanding => ({
  user_id: id,
  format: "blacktop",
  rating,
  wins: games,
  losses: 0,
  updated_at,
});
const me = row("m", 1100);

// ── Happy ────────────────────────────────────────────────────────────

test("a qualified player's place is one more than the qualified, active ratings above them", () => {
  const above = [row("a", 1400), row("b", 1300), row("c", 1200), row("d", 1150), row("e", 1120), row("f", 1101), me];
  assert.deepEqual(placeOnBoard(me, above, NOW), { place: 7, gamesNeeded: 0, inactive: false });
});

test("a tie goes to whoever has played more", () => {
  assert.equal(placeOnBoard(me, [row("a", 1100, 20)], NOW).place, 2);
  assert.equal(placeOnBoard(me, [row("a", 1100, 5)], NOW).place, 1);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("ratings above that don't count yet (too few games, or not played lately) don't push the player down", () => {
  const above = [row("a", 1500, 2), row("b", 1400, 10, "2026-10-01T00:00:00Z"), row("c", 1300)];
  assert.equal(placeOnBoard(me, above, NOW).place, 2);
});

test("a player with too few games isn't placed, and is told how many more", () => {
  assert.deepEqual(placeOnBoard(row("m", 1100, 2), [], NOW), {
    place: null,
    gamesNeeded: RATING_BOARD_MIN_GAMES - 2,
    inactive: false,
  });
});

test("a player who hasn't played lately isn't placed until they play", () => {
  assert.deepEqual(placeOnBoard(row("m", 1100, 10, "2026-10-01T00:00:00Z"), [], NOW), {
    place: null,
    gamesNeeded: 0,
    inactive: true,
  });
});
