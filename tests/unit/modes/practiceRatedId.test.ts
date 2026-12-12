/**
 * A practice puzzle's id in the shared puzzle ratings table
 * (src/domain/modes/dailyRatings practiceRatedId): the format, then the
 * puzzle's own id, never the same as a day's.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyRatedId, practiceRatedId } from "@/domain/modes/dailyRatings";
import { practicePuzzleId } from "@/domain/modes/puzzleIds";
import { endlessSeed } from "@/domain/modes/higherLower";

// ── Happy ────────────────────────────────────────────────────────────

test("a practice puzzle is rated under its format and its own id", () => {
  const id = practicePuzzleId(0.5);
  assert.equal(practiceRatedId("beat-the-number", id), `beat-the-number:${id}`);
  assert.equal(practiceRatedId("higher-lower", endlessSeed(0.5)), `higher-lower:${endlessSeed(0.5)}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the same practice id in two formats is two puzzles, and none is a day's puzzle", () => {
  const id = practicePuzzleId(0.25);
  assert.notEqual(practiceRatedId("rescue-job", id), practiceRatedId("beat-the-number", id));
  assert.notEqual(practiceRatedId("rescue-job", id), dailyRatedId("rescue-job", "2026-12-11"));
});

// ── Invalid input: n/a, the id is checked by the route (isPuzzleId, isRunSeed) before it's rated.
