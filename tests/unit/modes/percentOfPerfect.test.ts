// How close a Perfect Team got to the best one (percentOfPerfect,
// src/domain/modes/perfectTeam.ts): 100 is perfect, to one decimal, never above 100.
import assert from "node:assert/strict";
import { test } from "node:test";
import { percentOfPerfect } from "@/domain/modes/perfectTeam";

// ── Happy ────────────────────────────────────────────────────────────

test("the best team's score is 100%", () => {
  assert.equal(percentOfPerfect(90, 90), 100);
});

test("a lower score is its share of the best, to one decimal", () => {
  assert.equal(percentOfPerfect(81, 90), 90);
  assert.equal(percentOfPerfect(80, 90), 88.9);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a score above the best (rounding) is held to 100%", () => {
  assert.equal(percentOfPerfect(95, 90), 100);
});

// ── Invalid input ────────────────────────────────────────────────────

test("with no best team (0 or less) the percentage is 0", () => {
  assert.equal(percentOfPerfect(50, 0), 0);
  assert.equal(percentOfPerfect(50, -Infinity), 0);
});
