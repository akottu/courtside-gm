/**
 * standardSeatedStrength: a group of players' strength as a Standard five,
 * seated in their best slots, summed and divided by the slot count (missing
 * players count as 0). The team measure inside standardSpread.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { standardSeatedStrength } from "@/domain/simulation/luck";
import { madeUpPlayer } from "../../helpers/draft";
import { FIVE_POSITIONS } from "../../helpers/coreSim";

// ── Happy ────────────────────────────────────────────────────────────

test("five players listed out of order are seated in their natural slots: no penalty", () => {
  const team = ["C", "SF", "PG", "PF", "SG"].map((pos, i) => madeUpPlayer(90 - i * 5, [pos]));
  assert.equal(standardSeatedStrength(team), (90 + 85 + 80 + 75 + 70) / 5);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("five centres can't all play centre: four pay the penalty for their best other slot", () => {
  const team = FIVE_POSITIONS.map(() => madeUpPlayer(80, ["C"]));
  // C at C 0, PF 2, SF 5, SG 8, PG 12.
  assert.equal(standardSeatedStrength(team), (400 - 27) / 5);
});

test("fewer players than slots: the missing ones count as 0", () => {
  const two = [madeUpPlayer(90, FIVE_POSITIONS), madeUpPlayer(80, FIVE_POSITIONS)];
  assert.equal(standardSeatedStrength(two), 170 / 5);
  assert.equal(standardSeatedStrength(two, 2), 85);
});

// ── Invalid input ────────────────────────────────────────────────────

test("no players is 0", () => {
  assert.equal(standardSeatedStrength([]), 0);
});
