// How many positions a player is from a slot: positionDistance
// (src/domain/draft/positionPenalty.ts), on the line PG, SG, SF, PF, C, from
// the nearest position he plays. Only penaltyForSlot uses it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { positionDistance } from "@/domain/draft/positionPenalty";

// ── Happy ───────────────────────────────────────────────────────────

test("the distance is counted along PG, SG, SF, PF, C from the nearest position he plays", () => {
  assert.equal(positionDistance(["PG"], "C"), 4);
  assert.equal(positionDistance(["C"], "SG"), 3);
  assert.equal(positionDistance(["PF", "PG"], "C"), 1);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a position he plays is 0 away", () => {
  assert.equal(positionDistance(["SG", "SF"], "SF"), 0);
});

// ── Invalid input ───────────────────────────────────────────────────

test("unknown positions are skipped; with none known, or an unknown slot, the distance is 0", () => {
  assert.equal(positionDistance(["G-F", "C"], "PG"), 4);
  assert.equal(positionDistance(["G-F"], "PG"), 0);
  assert.equal(positionDistance([], "PG"), 0);
  assert.equal(positionDistance(["PG"], "W"), 0);
});
