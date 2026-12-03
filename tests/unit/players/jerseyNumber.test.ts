// The jersey number shown for a player (jerseyNumber, src/domain/types.ts):
// "00" is its own number, not 0.
// Invalid input: n/a, the player comes from the pool data or a saved game.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPool } from "@/domain/players/pools";
import { jerseyNumber } from "@/domain/types";

// ── Happy ────────────────────────────────────────────────────────────

test("a double-zero player shows 00", () => {
  assert.equal(jerseyNumber({ number: 0, doubleZero: true }), "00");
});

test("Robert Parish wears 00 in the pool data", () => {
  const parish = getPool("celtics-legends").find((p) => p.name === "Robert Parish");
  assert.ok(parish, "fixture: Parish is a Celtics legend");
  assert.equal(jerseyNumber(parish), "00");
});

test("any other number shows as itself", () => {
  assert.equal(jerseyNumber({ number: 33 }), "33");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a plain 0 shows 0, not 00", () => {
  assert.equal(jerseyNumber({ number: 0 }), "0");
});
