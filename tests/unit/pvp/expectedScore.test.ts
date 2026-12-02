/** expectedScore: the chance a player rated `edge` points above an opponent wins (Elo, stretched to a 1200 scale). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { expectedScore } from "@/domain/pvp/rating";

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.005, `expected ${expected}, got ${actual}`);

test("a 300-point edge wins 64%, and 1800 points 97%", () => {
  near(expectedScore(300), 0.64);
  near(expectedScore(1800), 0.97);
});

test("no edge is an even game", () => {
  assert.equal(expectedScore(0), 0.5);
});

test("a deficit is the mirror of an edge", () => {
  assert.ok(Math.abs(expectedScore(-300) + expectedScore(300) - 1) < 1e-12);
});

// ── Invalid input (out-of-range edges) ──────────────────────────────

test("an impossibly large edge or deficit stays a probability: 1 and 0, never past them", () => {
  assert.equal(expectedScore(1e6), 1);
  assert.equal(expectedScore(-1e6), 0);
  assert.equal(expectedScore(Infinity), 1);
  assert.equal(expectedScore(-Infinity), 0);
});
