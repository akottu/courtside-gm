// A saved game's result as shown (shownResult; src/domain/gameRecord.ts):
// the series result, or a one-game mode's score (Blacktop: "21-14", not "1-0").
import assert from "node:assert/strict";
import { test } from "node:test";
import { shownResult } from "@/domain/gameRecord";

const game = (user_score: number, cpu_score: number, n = 1) => ({
  series_result: "1-0",
  series_log: Array.from({ length: n }, (_, i) => ({
    game: i + 1,
    user_score,
    cpu_score,
    user_win: user_score > cpu_score,
    user_home_court: false,
  })),
});

// ── Happy ────────────────────────────────────────────────────────────

test("a one-game result shows that game's score, winner first, won or lost", () => {
  assert.equal(shownResult(game(21, 14)), "21-14");
  assert.equal(shownResult(game(18, 22)), "22-18");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a series shows its series result, not a game's score", () => {
  assert.equal(shownResult({ ...game(110, 98, 6), series_result: "4-2" }), "4-2");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a game saved without its games (an old row) shows its series result", () => {
  assert.equal(shownResult({ series_result: "4-1", series_log: [] }), "4-1");
  assert.equal(shownResult({ series_result: "1-0", series_log: undefined as never }), "1-0");
});
