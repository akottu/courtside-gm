/**
 * Action: the Gauntlet board (gauntletStreakBoard,
 * src/domain/progression/modeBoards.ts), shown on the modes page and paid
 * every hour (src/server/ratingPay.ts): GMs ranked by their longest run of
 * straight wins, then their Gauntlet rating, then more wins. On it:
 * RATING_BOARD_MIN_GAMES games and one in the last RATING_ACTIVE_DAYS days;
 * the standings and pay take the top RATING_PAY_PLACES (topOf).
 *
 * Invalid input: n/a, the games are the server's own saved rows.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { bestStreak, gauntletStreakBoard, placeOn, topOf, type BoardGame } from "@/domain/progression/modeBoards";
import { RATING_ACTIVE_DAYS, RATING_BOARD_MIN_GAMES, RATING_PAY_PLACES } from "@/domain/progression/ratingPay";

const NOW = new Date("2026-12-01T06:40:00Z");
/** A Gauntlet game `minute` minutes into the hour before NOW. */
const g = (user: string, won: boolean, minute: number): BoardGame => ({
  user_id: user,
  user_won: won,
  series_result: won ? "4-1" : "1-4",
  played_at: new Date(NOW.getTime() - 3600_000 + minute * 60_000).toISOString(),
});
const results = (user: string, wins: boolean[], from = 0) => wins.map((w, i) => g(user, w, from + i));
const board = (games: BoardGame[]) => gauntletStreakBoard(games, NOW).map((r) => [r.user_id, r.rank[0]]);

// ── Happy path ────────────────────────────────────────────────────────────────

test("GMs are ranked by their longest run of straight wins, not their total wins", () => {
  // a: six straight. b: three, a loss, then three more (six wins, best run three).
  const games = [
    ...results("a", [true, true, true, true, true, true]),
    ...results("b", [true, true, true, false, true, true, true], 10),
  ];
  assert.deepEqual(board(games), [
    ["a", 6],
    ["b", 3],
  ]);
});

test("games count in the order they were played, whatever order they arrive in", () => {
  // In time order: three wins, then two losses: best run three. In the order given it would read one.
  const games = results("a", [true, true, true, false, false]);
  assert.deepEqual(board([0, 3, 1, 4, 2].map((i) => games[i])), [["a", 3]]);
});

test("two GMs with the same best run are ordered by their Gauntlet rating, whoever has more wins", () => {
  const games = [
    ...results("a", [true, true, false, false, false]),
    ...results("b", [true, true, false, true, false], 10),
  ];
  const rating: Record<string, number> = { a: 1400, b: 1200 };
  assert.deepEqual(
    gauntletStreakBoard(games, NOW, (id) => rating[id]).map((r) => [r.user_id, r.rank]),
    [
      ["a", [2, 1400]],
      ["b", [2, 1200]],
    ],
  );
});

test("with the same best run and no ratings, more wins rank higher", () => {
  const games = [
    ...results("a", [true, true, false, false, false]),
    ...results("b", [true, true, false, true, false], 10),
  ];
  assert.deepEqual(board(games), [
    ["b", 2],
    ["a", 2],
  ]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test(`a GM with fewer than ${RATING_BOARD_MIN_GAMES} games isn't on the board, however long the run`, () => {
  const games = [
    ...results("short", Array(RATING_BOARD_MIN_GAMES - 1).fill(true)),
    ...results("enough", Array(RATING_BOARD_MIN_GAMES).fill(false), 10),
  ];
  assert.deepEqual(board(games), [["enough", 0]]);
});

test(`a GM with no game in the last ${RATING_ACTIVE_DAYS} days is off the board`, () => {
  const old = (user: string) =>
    Array.from({ length: 6 }, (_, i) => ({
      ...g(user, true, i),
      played_at: new Date(NOW.getTime() - (RATING_ACTIVE_DAYS * 86_400_000 + (i + 1) * 60_000)).toISOString(),
    }));
  assert.deepEqual(board([...old("gone"), ...results("here", [false, false, false, false, false])]), [["here", 0]]);
});

test(`everyone eligible is on the board, in order; the standings and pay take the top ${RATING_PAY_PLACES}`, () => {
  const games = Array.from({ length: RATING_PAY_PLACES + 2 }, (_, k) =>
    results(`gm${k}`, [...Array(k).fill(true), ...Array(RATING_BOARD_MIN_GAMES).fill(false)], k * 20),
  ).flat();
  const all = gauntletStreakBoard(games, NOW);
  assert.equal(all.length, RATING_PAY_PLACES + 2);
  assert.equal(topOf(all).length, RATING_PAY_PLACES);
  assert.deepEqual([all[0].user_id, all[0].rank[0]], [`gm${RATING_PAY_PLACES + 1}`, RATING_PAY_PLACES + 1]);
  // A GM's place is where the board has them, past the top too.
  assert.deepEqual(
    [placeOn(all, `gm${RATING_PAY_PLACES + 1}`), placeOn(all, "gm0"), placeOn(all, "nobody")],
    [1, RATING_PAY_PLACES + 2, null],
  );
});

// ── bestStreak: a GM's own streak, on the board or not (New game's tile) ─────

test("a GM's best streak counts in the order the games were played, on the board or not", () => {
  const games = results("few", [true, true, false, true]).reverse();
  assert.equal(bestStreak(games), 2);
});

test("no games, or only losses, is a best streak of 0", () => {
  assert.deepEqual([bestStreak([]), bestStreak(results("l", [false, false]))], [0, 0]);
});
