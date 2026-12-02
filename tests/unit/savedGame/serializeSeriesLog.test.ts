// A series' games as saved in a game row: serializeSeriesLog (src/domain/gameRecord.ts).
// Sad / invalid: n/a, a field-by-field copy of a series the simulation built.
import assert from "node:assert/strict";
import { test } from "node:test";
import { serializeSeriesLog } from "@/domain/gameRecord";

test("each game is saved in snake_case with its scores, winner and home court, in order", () => {
  const log = serializeSeriesLog({
    games: [
      { game: 1, userScore: 101, cpuScore: 99, userWin: true, userHomeCourt: true },
      { game: 3, userScore: 88, cpuScore: 97, userWin: false, userHomeCourt: false },
    ],
    userWins: 1,
    cpuWins: 1,
    winner: "user",
  });
  assert.deepEqual(log, [
    { game: 1, user_score: 101, cpu_score: 99, user_win: true, user_home_court: true },
    { game: 3, user_score: 88, cpu_score: 97, user_win: false, user_home_court: false },
  ]);
});
