/**
 * Action: how many rounds a saved Playoff run won (playoffRoundsWon,
 * src/domain/progression/modeBoards.ts), which ranks the Playoff Run board
 * (titles, finals, semis) that the modes page shows and the hourly pay pays.
 * 0 = out in the quarterfinals, 3 = champion. Bracket saves store
 * "roundsWon-lost" ("2-1" lost the Finals); the first version stored a 7-game
 * series score ("4-2"), which only says whether the run ended in a title.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { PLAYOFF_SIXTEEN_FROM, playoffRoundsWon } from "@/domain/progression/modeBoards";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a run that won the title won all three rounds, whatever its score says", () => {
  assert.deepEqual(
    ["3-0", "4-2", null, ""].map((s) => playoffRoundsWon(s, true)),
    [3, 3, 3, 3],
  );
});

test("a lost run won the rounds before its loss: quarterfinal 0, semifinal 1, Finals 2", () => {
  assert.deepEqual(
    ["0-1", "1-1", "2-1"].map((s) => playoffRoundsWon(s, false)),
    [0, 1, 2],
  );
});

test("a 16-team run (from PLAYOFF_SIXTEEN_FROM) counts from the title: Finals 2, semifinal 1, earlier 0", () => {
  const at = "2026-12-07T00:00:00Z";
  assert.deepEqual(
    ["0-1", "1-1", "2-1", "3-1"].map((s) => playoffRoundsWon(s, false, at)),
    [0, 0, 1, 2],
  );
  assert.equal(playoffRoundsWon("4-0", true, at), 3);
});

test("an 8-team run saved before PLAYOFF_SIXTEEN_FROM is read as before", () => {
  assert.equal(playoffRoundsWon("2-1", false, "2026-12-01T00:00:00Z"), 2);
  assert.equal(playoffRoundsWon("2-1", false, PLAYOFF_SIXTEEN_FROM), 1);
});

// ── Sad path ─────────────────────────────────────────────────────────────────

test("an old 7-game score on a lost run counts as out in the first round", () => {
  assert.deepEqual(
    ["4-2", "2-4", "3-4", "0-4"].map((s) => playoffRoundsWon(s, false)),
    [0, 0, 0, 0],
  );
});

test("a lost run never counts as a title, even when its score says three rounds won", () => {
  assert.equal(playoffRoundsWon("3-0", false), 2);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a missing, empty or unreadable score on a lost run counts as out in the first round", () => {
  assert.deepEqual(
    [null, "", "abc", "x-1", "2", "two-one"].map((s) => playoffRoundsWon(s, false)),
    [0, 0, 0, 0, 0, 0],
  );
});
