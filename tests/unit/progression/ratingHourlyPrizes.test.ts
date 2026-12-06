/**
 * Action: the hourly prizes a mode's board shows, 1st to 5th (hourlyPrizes:
 * ModeStandings, and what hourlyCoins pays).
 * Standard pays the most; every other paid board (the mode ratings, The Cut's
 * best streaks, Playoff Run's titles) pays the same smaller prizes.
 *
 * Sad path: a rating that isn't paid (Playoff Run's, ranked by titles instead;
 * solo Gauntlet's, ranked by best streak) shows no prizes, and the page hides them.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hourlyCoins,
  hourlyPrizes,
  RANKED_PAY_BOARDS,
  RATING_PAY_FORMATS,
  RATING_PAY_PLACES,
} from "@/domain/progression/ratingPay";

// ── Happy path ────────────────────────────────────────────────────────────────

test("each board shows one prize per paid place, biggest first", () => {
  for (const mode of ["standard", "blacktop"]) {
    const p = hourlyPrizes(mode);
    assert.equal(p.length, RATING_PAY_PLACES, mode);
    assert.deepEqual(
      [...p].sort((a, b) => b - a),
      [...p],
      mode,
    );
  }
});

test("Standard's prizes are bigger, place for place, than another mode's", () => {
  const s = hourlyPrizes("standard");
  const o = hourlyPrizes("blacktop");
  s.forEach((coins, i) => assert.ok(coins > o[i], `place ${i + 1}`));
});

test("every paid board other than Standard, ratings and ranked boards alike, shows the same prizes", () => {
  const others = [...RATING_PAY_FORMATS, ...RANKED_PAY_BOARDS].filter((b) => b !== "standard");
  assert.ok(others.includes("gauntlet-streak") && others.includes("playoff-runs"));
  for (const board of others) assert.deepEqual(hourlyPrizes(board), hourlyPrizes("blacktop"), board);
});

test("every puzzle and solo mode's board is paid too", () => {
  for (const mode of ["perfect-team", "higher-lower", "starting-grid", "connections", "beat-the-number", "rescue-job"])
    assert.deepEqual(hourlyPrizes(mode), hourlyPrizes("blacktop"), mode);
});

test("the prizes shown are what each place is paid", () => {
  for (const mode of ["standard", "gauntlet", "playoff-runs"]) {
    hourlyPrizes(mode).forEach((coins, i) => assert.equal(hourlyCoins(mode, i + 1), coins, `${mode} ${i + 1}`));
  }
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a rating paid by its own board instead (Playoff Run's, solo Gauntlet's) shows no prizes", () => {
  for (const mode of ["playoff-run", "solo-gauntlet"]) assert.deepEqual(hourlyPrizes(mode), [], mode);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown or wrong-case mode shows no prizes, never Standard's", () => {
  for (const mode of ["no-such-mode", "", "Standard"]) assert.deepEqual(hourlyPrizes(mode), [], mode);
});
