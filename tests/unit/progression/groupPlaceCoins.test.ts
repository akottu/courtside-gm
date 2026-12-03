/**
 * Action: the coins a person gets for where they finished a group game
 * (groupPlaceCoins: src/server/groupServer.ts pays every Playoff Run, The Cut
 * and Gauntlet finisher with it, and the group page shows it). A group game
 * pays like any game: a win's coins for 1st, a loss's coins for every other place.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { COINS, gameCoins, groupPlaceCoins } from "@/domain/progression/coins";

const winPay = gameCoins({ won: true, isPvp: false, seriesResult: "4-2" }).total;
const lossPay = gameCoins({ won: false, isPvp: false, seriesResult: "2-4" }).total;

// ── Happy path ────────────────────────────────────────────────────────────────

test("1st place is paid what winning a (non-Standard) game pays", () => {
  assert.equal(groupPlaceCoins(1), winPay);
  assert.equal(groupPlaceCoins(1), COINS.CPU_WIN);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("2nd place down to last (8th) is paid what losing a game pays, never more", () => {
  for (let place = 2; place <= 8; place++) assert.equal(groupPlaceCoins(place), lossPay, `place ${place}`);
  assert.ok(lossPay > 0 && lossPay < winPay);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a place that isn't a whole number from 1 (0, negative, fractional, NaN) is never paid the winner's coins", () => {
  for (const place of [0, -1, 0.5, 1.5, Number.NaN]) assert.equal(groupPlaceCoins(place), lossPay, String(place));
});
