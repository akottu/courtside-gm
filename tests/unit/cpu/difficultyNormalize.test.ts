// Mapping the old difficulty ids to the seven levels (normalizeDifficulty,
// src/domain/cpu/cpu.ts; used by ratings, bot games, the Gauntlet and every CPU brain).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, normalizeDifficulty } from "@/domain/cpu/cpu";

test("the old ids easy, medium and hard become Pro, Starter and All-NBA", () => {
  assert.equal(normalizeDifficulty("easy"), "pro");
  assert.equal(normalizeDifficulty("medium"), "starter");
  assert.equal(normalizeDifficulty("hard"), "superstar");
});

test("every current level id stays as it is", () => {
  for (const id of CPU_TIER_IDS) assert.equal(normalizeDifficulty(id), id);
});

// Invalid input: not applicable. The argument is typed as a difficulty; values
// from outside go through parseDifficulty or cpuSeatTier first.
