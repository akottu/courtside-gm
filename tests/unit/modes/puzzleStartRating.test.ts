// A puzzle's first rating (puzzleStartRating, from the CPU levels' tries,
// cpuPuzzleResults; src/domain/modes/perfectPuzzles.ts; src/server/perfectPuzzles
// stores it): the rating at which the seven levels' results are what you'd
// expect. The more the levels solve, the lower it starts; inside the puzzle range.
// Invalid input: n/a, the puzzle comes from puzzlePlayers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import {
  PUZZLE_CPU_TRIES,
  PUZZLE_RATING_MAX,
  PUZZLE_RATING_MIN,
  cpuPuzzleResults,
  puzzleStartRating,
} from "@/domain/modes/perfectPuzzles";
import { CPU_START_RATINGS } from "@/domain/pvp/rating";
import { madeUpPlayer } from "../../helpers/draft";
import { madeUpPuzzle } from "../../helpers/perfectPuzzles";

const ROWS = Array.from({ length: 12 }, (_, i) => {
  const priced = madeUpPuzzle(`psr-${i}`);
  const solved = cpuPuzzleResults(priced, "modern-day", `psr-${i}`).reduce<number>((s, r) => s + r.result, 0);
  return { solved, rating: puzzleStartRating(priced, "modern-day", `psr-${i}`) };
}).sort((x, y) => x.solved - y.solved);

// ── Happy ────────────────────────────────────────────────────────────

test("every CPU level gets the same number of tries, each at its own rating", () => {
  const results = cpuPuzzleResults(madeUpPuzzle("psr-tries"), "modern-day", "psr-tries");
  for (const tier of CPU_TIER_IDS) {
    const mine = results.filter((r) => r.tier === tier);
    assert.equal(mine.length, PUZZLE_CPU_TRIES, tier);
    assert.ok(
      mine.every((r) => r.rating === CPU_START_RATINGS[tier]),
      tier,
    );
  }
});

test("the more the CPU levels solve a puzzle, the lower it starts (never higher)", () => {
  for (let i = 1; i < ROWS.length; i++)
    assert.ok(ROWS[i].rating <= ROWS[i - 1].rating, `${JSON.stringify(ROWS[i - 1])} then ${JSON.stringify(ROWS[i])}`);
  assert.ok(ROWS[ROWS.length - 1].solved > ROWS[0].solved, "fixture: the puzzles differ in difficulty");
  assert.ok(ROWS[ROWS.length - 1].rating < ROWS[0].rating, "and so do their ratings");
});

test("every start rating is inside the puzzle range", () => {
  for (const r of ROWS) assert.ok(r.rating >= PUZZLE_RATING_MIN && r.rating <= PUZZLE_RATING_MAX, `${r.rating}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a puzzle every level solves every time starts at the bottom of the range", () => {
  // Exactly five players: there's only one team to pick.
  const five = ["PG", "SG", "SF", "PF", "C"].map((pos) => ({ player: madeUpPlayer(85, [pos]), price: 5 }));
  assert.equal(puzzleStartRating(five, "modern-day", "psr-trivial"), PUZZLE_RATING_MIN);
});
