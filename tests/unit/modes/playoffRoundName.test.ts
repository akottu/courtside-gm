/**
 * playoffRoundName (src/domain/modes/franchise.ts): a Franchise playoff
 * round's name, counted back from the final.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { playoffRoundName } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("in an eight-team bracket the rounds are Quarterfinals, Semifinals, Final", () => {
  assert.deepEqual(
    [1, 2, 3].map((r) => playoffRoundName(r, 3)),
    ["Quarterfinals", "Semifinals", "Final"],
  );
});

test("a smaller bracket counts back from the final too", () => {
  assert.deepEqual(
    [1, 2].map((r) => playoffRoundName(r, 2)),
    ["Semifinals", "Final"],
  );
  assert.equal(playoffRoundName(1, 1), "Final");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("rounds before the quarterfinals are numbered", () => {
  assert.deepEqual(
    [1, 2, 3, 4].map((r) => playoffRoundName(r, 4)),
    ["Round 1", "Quarterfinals", "Semifinals", "Final"],
  );
});

// ── Invalid input ────────────────────────────────────────────────────

test("a round past the final is just numbered, not called the Final", () => {
  assert.equal(playoffRoundName(5, 3), "Round 5");
});
