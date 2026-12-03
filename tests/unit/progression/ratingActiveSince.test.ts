/**
 * Action: the earliest last rated game that still keeps a GM on a rating board
 * (activeSince: the boards' database query in server/ratingPay.ts,
 * RatingLeaderboard and AlternativeModes): exactly RATING_ACTIVE_DAYS (14) days
 * before now, to the millisecond, whatever the clocks did in between.
 *
 * Sad path: none, date arithmetic with no refusal. Invalid input: none, `now`
 * is always the clock.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { activeSince, RATING_ACTIVE_DAYS, ratingBoard } from "@/domain/progression/ratingPay";

test("active means a rated game in the last 14 days, to the millisecond", () => {
  assert.equal(RATING_ACTIVE_DAYS, 14);
  assert.equal(activeSince(new Date("2026-12-15T10:30:00.250Z")).toISOString(), "2026-12-01T10:30:00.250Z");
});

test("across the autumn clock change it's still 14 x 24 hours, not 14 calendar days in Eastern time", () => {
  assert.equal(activeSince(new Date("2026-11-10T12:00:00Z")).toISOString(), "2026-10-27T12:00:00.000Z");
});

test("a GM whose last game is exactly at activeSince is on the board, a millisecond earlier is not", () => {
  const now = new Date("2026-12-15T10:30:00Z");
  const row = (id: string, at: Date) => ({
    user_id: id,
    format: "standard",
    rating: 1100,
    wins: 5,
    losses: 0,
    updated_at: at.toISOString(),
  });
  const since = activeSince(now);
  const board = ratingBoard([row("in", since), row("out", new Date(since.getTime() - 1))], "standard", now);
  assert.deepEqual(
    board.map((r) => r.user_id),
    ["in"],
  );
});

test("it doesn't change the `now` it was given", () => {
  const now = new Date("2026-12-15T10:30:00Z");
  activeSince(now);
  assert.equal(now.toISOString(), "2026-12-15T10:30:00.000Z");
});
