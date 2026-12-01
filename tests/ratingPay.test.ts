import assert from "node:assert/strict";
import { test } from "node:test";
import { COINS, gameCoins } from "@/domain/progression/coins";
import {
  hourlyCoins,
  payHour,
  RATING_ACTIVE_DAYS,
  RATING_BOARD_MIN_GAMES,
  RATING_HOURLY,
  RATING_PAY_FORMATS,
  ratingBoard,
  ratingPayments,
  type RatingStanding,
} from "@/domain/progression/ratingPay";

const NOW = new Date("2026-12-01T06:40:00Z");
const recent = "2026-11-30T20:00:00Z";
const row = (user: string, format: string, rating: number, games = 10, at = recent): RatingStanding => ({
  user_id: user,
  format,
  rating,
  wins: Math.ceil(games / 2),
  losses: Math.floor(games / 2),
  updated_at: at,
});

test("Standard pays the most each hour", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((p) => hourlyCoins("standard", p)),
    [...RATING_HOURLY.standard],
  );
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((p) => hourlyCoins("blacktop", p)),
    [...RATING_HOURLY.other],
  );
  assert.equal(hourlyCoins("standard", 6), 0);
  assert.ok(RATING_HOURLY.standard[0] > RATING_HOURLY.other[0]);
});

test("the board: enough games, played lately, best first, five places", () => {
  const old = new Date(NOW.getTime() - (RATING_ACTIVE_DAYS + 1) * 86_400_000).toISOString();
  const rows = [
    row("a", "standard", 1500),
    row("b", "standard", 1700),
    row("c", "standard", 1900, RATING_BOARD_MIN_GAMES - 1), // too few games
    row("d", "standard", 2000, 30, old), // not played lately
    row("e", "standard", 1500, 20), // ties a, more games
    row("f", "standard", 1200),
    row("g", "standard", 1100),
    row("h", "standard", 1000),
    row("z", "blacktop", 2500),
  ];
  assert.deepEqual(
    ratingBoard(rows, "standard", NOW).map((r) => r.user_id),
    ["b", "e", "a", "f", "g"],
  );
});

test("payments: one per person, mode and hour", () => {
  const rows = [row("a", "standard", 1500), row("a", "blacktop", 1300), row("b", "blacktop", 1400)];
  const pay = ratingPayments(rows, NOW);
  assert.deepEqual(
    pay.map((p) => [p.userId, p.format, p.place, p.amount, p.ref]),
    [
      ["a", "standard", 1, RATING_HOURLY.standard[0], "standard@2026-12-01T06"],
      ["b", "blacktop", 1, RATING_HOURLY.other[0], "blacktop@2026-12-01T06"],
      ["a", "blacktop", 2, RATING_HOURLY.other[1], "blacktop@2026-12-01T06"],
    ],
  );
  assert.equal(payHour(new Date("2026-12-01T06:59:59Z")), payHour(NOW));
  assert.ok(RATING_PAY_FORMATS.includes("standard") && RATING_PAY_FORMATS.includes("playoff-run"));
});

test("Standard game coins are worth more", () => {
  const alt = gameCoins({ won: true, isPvp: false, seriesResult: "4-0" });
  const std = gameCoins({ won: true, isPvp: false, seriesResult: "4-0", standard: true });
  assert.equal(alt.total, COINS.CPU_WIN + COINS.SWEEP_BONUS);
  assert.equal(std.total, alt.total * COINS.STANDARD_MULTIPLIER);
  assert.equal(
    gameCoins({ won: false, isPvp: true, seriesResult: "4-3", standard: true }).total,
    COINS.CPU_LOSS * COINS.STANDARD_MULTIPLIER,
  );
});
