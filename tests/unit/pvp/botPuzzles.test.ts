/**
 * Action: an AI GM's tries at the daily puzzles (src/domain/pvp/botPuzzles,
 * rescueMovesAs in src/domain/modes/rescueJob): every try is one the server
 * accepts (a finished Higher or Lower run, five market players, bids that
 * finish the rescue), and a higher level reads players better.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { botBeatPicks, botHigherLowerGuesses } from "@/domain/pvp/botPuzzles";
import { dailyBeatId, makeBeatPuzzle, playBeat } from "@/domain/modes/beatTheNumber";
import { dailyRunSeed, replayRun } from "@/domain/modes/higherLower";
import { dailyPuzzleId } from "@/domain/modes/puzzleIds";
import { makeRescuePuzzle, rescueMovesAs, rescueReplay } from "@/domain/modes/rescueJob";

const DAYS = ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25"];

// ── Happy ────────────────────────────────────────────────────────────

test("a bot's Higher or Lower guesses are a finished run, ending on its first miss", () => {
  for (const day of DAYS) {
    const guesses = botHigherLowerGuesses(dailyRunSeed(day), "starter", `t:${day}`);
    const replay = replayRun(dailyRunSeed(day), guesses);
    assert.ok(replay, day);
    assert.equal(replay.streak, guesses.length - 1, day);
  }
});

test("a Legend reads the cards better than a Rookie: longer runs over a week", () => {
  const total = (skill: "rookie" | "legend") =>
    DAYS.reduce((n, day) => n + botHigherLowerGuesses(dailyRunSeed(day), skill, `t:${day}`).length, 0);
  assert.ok(total("legend") > total("rookie"));
});

test("a bot's Beat the Number try is five different players from the market", () => {
  const puzzle = makeBeatPuzzle(dailyBeatId(DAYS[0]));
  const picks = botBeatPicks(puzzle, "all-star", "t");
  assert.equal(new Set(picks).size, 5);
  assert.ok(playBeat(puzzle, picks));
});

test("a bot's Rescue Job bids finish the draft", () => {
  const puzzle = makeRescuePuzzle(dailyPuzzleId(DAYS[1]));
  const moves = rescueMovesAs(puzzle, "pro", "t");
  assert.ok(moves);
  assert.ok(rescueReplay(puzzle, moves));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the same bot on the same day plays the same try", () => {
  assert.deepEqual(
    botHigherLowerGuesses(dailyRunSeed(DAYS[2]), "pro", "same"),
    botHigherLowerGuesses(dailyRunSeed(DAYS[2]), "pro", "same"),
  );
  const puzzle = makeBeatPuzzle(dailyBeatId(DAYS[2]));
  assert.deepEqual(botBeatPicks(puzzle, "pro", "same"), botBeatPicks(puzzle, "pro", "same"));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a level it doesn't know plays as a Starter; a run of one card has no guesses", () => {
  const run = dailyRunSeed(DAYS[3]);
  assert.deepEqual(botHigherLowerGuesses(run, "nonsense" as never, "x"), botHigherLowerGuesses(run, "starter", "x"));
  assert.deepEqual(botHigherLowerGuesses(run, "legend", "x", []), []);
});
