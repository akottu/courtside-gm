/**
 * Action: Cinderella's tournament (src/domain/modes/cinderella): each round's
 * name and CPU level (cinderellaRound), and your budget in it
 * (cinderellaBudget): $10 to start, $3 more per win, never past the full $25.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CINDERELLA_RAISE,
  CINDERELLA_ROUND_COUNT,
  CINDERELLA_START_BUDGET,
  cinderellaBudget,
  cinderellaRound,
} from "@/domain/modes/cinderella";
import { STARTING_BUDGET } from "@/domain/types";

// ── Happy ────────────────────────────────────────────────────────────

test("six rounds, Pro in the Round of 64 up to Legend in the Championship", () => {
  assert.equal(CINDERELLA_ROUND_COUNT, 6);
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((r) => [cinderellaRound(r).name, cinderellaRound(r).difficulty]),
    [
      ["Round of 64", "pro"],
      ["Round of 32", "starter"],
      ["Sweet 16", "all-star"],
      ["Elite Eight", "superstar"],
      ["Final Four", "hall-of-fame"],
      ["Championship", "legend"],
    ],
  );
});

test("you start short and every win adds the raise", () => {
  assert.equal(cinderellaBudget(1), CINDERELLA_START_BUDGET);
  assert.equal(cinderellaBudget(2), CINDERELLA_START_BUDGET + CINDERELLA_RAISE);
  assert.ok(cinderellaBudget(1) < STARTING_BUDGET, "the 16 seed always starts with less than the CPU");
  for (let r = 2; r <= CINDERELLA_ROUND_COUNT; r++) assert.ok(cinderellaBudget(r) > cinderellaBudget(r - 1));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the budget never passes the full budget", () => {
  for (let r = 1; r <= CINDERELLA_ROUND_COUNT; r++) assert.ok(cinderellaBudget(r) <= STARTING_BUDGET);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a round outside the tournament is clamped to the first or the last", () => {
  assert.equal(cinderellaRound(0).name, "Round of 64");
  assert.equal(cinderellaRound(99).name, "Championship");
  assert.equal(cinderellaBudget(-4), CINDERELLA_START_BUDGET);
});
