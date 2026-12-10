/**
 * Action: the coins a person gets for where they finished a group game
 * (groupPlaceCoins: src/server/groupServer.ts pays every finisher of The Cut,
 * Sealed List, Read the Room and Playoff Run with friends, and the group pages
 * show it; Tag Team pays each GM on a team, tagTeamCoins). The bigger the
 * field, the more each place pays: 1st of 8 is 500, a field of 2 pays like a
 * 1v1 game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COINS,
  gameCoins,
  groupPlaceCoins,
  groupPrizeLines,
  groupPrizes,
  tagTeamCoins,
} from "@/domain/progression/coins";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a field of 8 pays 500 to 1st, down to 50 for 7th and 8th", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8].map((p) => groupPlaceCoins(p, 8)),
    [500, 300, 200, 150, 100, 75, 50, 50],
  );
  assert.deepEqual(groupPrizeLines(8).slice(0, 2), [
    { label: "1st", coins: 500 },
    { label: "2nd", coins: 300 },
  ]);
});

test("a field of 4 pays 250 to 1st; a field of 2 pays like a 1v1 game", () => {
  assert.deepEqual(groupPrizes(4), [250, 125, 75, 50]);
  assert.deepEqual(groupPrizes(2), [
    gameCoins({ won: true, isPvp: false, seriesResult: "4-2" }).total,
    gameCoins({ won: false, isPvp: false, seriesResult: "2-4" }).total,
  ]);
});

test("the same place pays more the bigger the field, and a better place always more in the same field", () => {
  for (let n = 3; n <= 8; n++) {
    assert.ok(groupPlaceCoins(1, n) > groupPlaceCoins(1, n - 1), `1st of ${n}`);
    const prizes = groupPrizes(n);
    for (let p = 1; p < prizes.length; p++) assert.ok(prizes[p - 1] >= prizes[p], `${n}: ${p}`);
  }
});

test("Tag Team pays each GM on the winning team 125, on the losing one 30", () => {
  assert.deepEqual([tagTeamCoins(true), tagTeamCoins(false)], [COINS.TAG_TEAM_WIN, COINS.TAG_TEAM_LOSS]);
  assert.deepEqual([tagTeamCoins(true), tagTeamCoins(false)], [125, 30]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a field bigger than 8 pays as 8; smaller than 2 pays as 2", () => {
  assert.deepEqual(groupPrizes(12), groupPrizes(8));
  assert.deepEqual(groupPrizes(1), groupPrizes(2));
  assert.equal(groupPlaceCoins(11, 12), 50, "a place past the table pays the last place");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a place that isn't a whole number from 1 pays nothing; a field that isn't a number pays as 2", () => {
  for (const place of [0, -1, 0.5, 1.5, Number.NaN]) assert.equal(groupPlaceCoins(place, 8), 0, String(place));
  assert.deepEqual(groupPrizes(Number.NaN), groupPrizes(2));
});
