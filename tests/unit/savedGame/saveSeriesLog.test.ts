// Saving a mode game's series (seriesLogOf, src/domain/modes/modeRecord.ts):
// the same snake_case game log the standard game writes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { seriesLogOf } from "@/domain/modes/modeRecord";

test("each game is saved in the standard snake_case shape, with its home court", () => {
  const log = seriesLogOf({
    games: [
      { game: 1, userScore: 21, cpuScore: 18, userWin: true, userHomeCourt: false },
      { game: 2, userScore: 90, cpuScore: 99, userWin: false, userHomeCourt: true },
    ],
  });

  assert.deepEqual(log, [
    { game: 1, user_score: 21, cpu_score: 18, user_win: true, user_home_court: false },
    { game: 2, user_score: 90, cpu_score: 99, user_win: false, user_home_court: true },
  ]);
});

test("a game with no home court known (Blacktop's neutral court) is saved as not the user's", () => {
  const [g] = seriesLogOf({ games: [{ game: 1, userScore: 21, cpuScore: 18, userWin: true }] });

  assert.equal(g.user_home_court, false);
});

test("a series with no games saves an empty log", () => {
  assert.deepEqual(seriesLogOf({ games: [] }), []);
});
