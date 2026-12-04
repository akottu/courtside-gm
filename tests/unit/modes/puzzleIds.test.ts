// Ids for the daily-plus-practice puzzles (dailyPuzzleId, practicePuzzleId,
// isPuzzleId, isDailyPuzzleId; src/domain/modes/puzzleIds.ts): a day's is
// d~<date>, a practice one x~<8 letters/digits>; a future day isn't one yet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyPuzzleId, isDailyPuzzleId, isPuzzleId, practicePuzzleId } from "@/domain/modes/puzzleIds";

const TODAY = "2026-12-03";

// ── Happy ────────────────────────────────────────────────────────────

test("today's, an earlier day's and a practice id are puzzles; only the days are daily", () => {
  const practice = practicePuzzleId(0.5);
  assert.match(practice, /^x~[a-z0-9]{8}$/);
  for (const id of [dailyPuzzleId(TODAY), dailyPuzzleId("2026-11-30"), practice])
    assert.equal(isPuzzleId(id, TODAY), true, id);
  assert.deepEqual([isDailyPuzzleId(dailyPuzzleId(TODAY)), isDailyPuzzleId(practice)], [true, false]);
});

test("a practice id keeps its 8 characters at either end of the range", () => {
  assert.equal(practicePuzzleId(0), "x~00000000");
  assert.match(practicePuzzleId(0.999999), /^x~[a-z0-9]{8}$/);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a future day isn't a puzzle yet", () => {
  assert.equal(isPuzzleId(dailyPuzzleId("2026-12-04"), TODAY), false);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("malformed ids aren't puzzles", () => {
  for (const id of [
    "",
    "d~",
    "d~2026-1-3",
    "x~AB",
    "x~abc!defg",
    "y~abcdefgh",
    "d~2026-12-01~x",
    "x~" + "a".repeat(17),
  ])
    assert.equal(isPuzzleId(id, TODAY), false, id);
});
