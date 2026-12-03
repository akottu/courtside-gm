/**
 * Action: the Playoff Run board (playoffRunBoard,
 * src/domain/progression/modeBoards.ts), shown on the modes page and paid
 * every hour (src/server/ratingPay.ts): GMs ranked by titles, then finals,
 * semifinals and runs. A saved run's result is "rounds won-lost" ("2-1" lost
 * the Finals, "3-0" champion); the first saves stored a 7-game score, which
 * only says whether it ended in a title. On it: RATING_BOARD_MIN_GAMES runs
 * and one in the last RATING_ACTIVE_DAYS days.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { playoffRunBoard, type BoardGame } from "@/domain/progression/modeBoards";
import { RATING_ACTIVE_DAYS } from "@/domain/progression/ratingPay";

const NOW = new Date("2026-12-01T06:40:00Z");
/** A saved run, `minute` minutes into the hour before NOW. */
const run = (user: string, result: string | null, champion: boolean, minute: number): BoardGame => ({
  user_id: user,
  user_won: champion,
  series_result: result,
  played_at: new Date(NOW.getTime() - 3600_000 + minute * 60_000).toISOString(),
});
const runs = (user: string, result: string | null, champion: boolean, n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => run(user, result, champion, from + i));
const board = (games: BoardGame[]) => playoffRunBoard(games, NOW).map((r) => [r.user_id, r.rank]);

// ── Happy path ────────────────────────────────────────────────────────────────

test("one title beats any number of Finals lost", () => {
  const games = [
    ...runs("finalist", "2-1", false, 5),
    ...runs("champ", "0-1", false, 4, 10),
    run("champ", "3-0", true, 20),
  ];
  assert.deepEqual(board(games), [
    ["champ", [1, 1, 1, 5]],
    ["finalist", [0, 5, 5, 5]],
  ]);
});

test("with no titles, more Finals rank higher, then more semifinals", () => {
  const games = [
    ...runs("semis", "1-1", false, 5),
    ...runs("final", "2-1", false, 1, 10),
    ...runs("final", "0-1", false, 4, 11),
  ];
  assert.deepEqual(
    board(games).map(([id]) => id),
    ["final", "semis"],
  );
});

test("a run saved as a 7-game score counts as a title if it was won, else as out in the first round", () => {
  const games = [...runs("old", "4-2", true, 1), ...runs("old", "4-2", false, 4, 1)];
  assert.deepEqual(board(games), [["old", [1, 1, 1, 5]]]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a GM with fewer than five runs isn't on the board, even with titles", () => {
  const games = [...runs("few", "3-0", true, 4), ...runs("enough", "0-1", false, 5, 10)];
  assert.deepEqual(
    board(games).map(([id]) => id),
    ["enough"],
  );
});

test(`a GM with no run in the last ${RATING_ACTIVE_DAYS} days is off the board`, () => {
  const stale = runs("stale", "3-0", true, 5).map((g, i) => ({
    ...g,
    played_at: new Date(NOW.getTime() - RATING_ACTIVE_DAYS * 86_400_000 - (i + 1) * 60_000).toISOString(),
  }));
  assert.deepEqual(
    board([...stale, ...runs("fresh", "0-1", false, 5, 10)]).map(([id]) => id),
    ["fresh"],
  );
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a run with no result, or one that isn't two numbers, counts as out in the first round", () => {
  const games = [run("odd", null, false, 0), run("odd", "abc", false, 1), ...runs("odd", "0-1", false, 3, 2)];
  assert.deepEqual(board(games), [["odd", [0, 0, 0, 5]]]);
});
