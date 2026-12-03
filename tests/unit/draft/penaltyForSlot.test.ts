// What it costs a player to play a slot: penaltyForSlot (src/domain/draft/positionPenalty.ts).
// The standard five-man roster's rule (draftRules STANDARD): 0, 2, 5, 8 or 12
// rating points for being 0 to 4 positions away (PG, SG, SF, PF, C) from the
// nearest position he plays. Placement, re-seating and team strength all use it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";

// ── Happy ───────────────────────────────────────────────────────────

test("a pure point guard loses 0, 2, 5, 8 and 12 in the PG, SG, SF, PF and C slots", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((slot) => penaltyForSlot(["PG"], slot)),
    [0, 2, 5, 8, 12],
  );
});

test("a center at point guard loses 12, the most there is", () => {
  assert.equal(penaltyForSlot(["C"], 0), 12);
});

test("a player with several positions pays only for the nearest one", () => {
  // PG/C at small forward: two away from either.
  assert.equal(penaltyForSlot(["PG", "C"], 2), 5);
  // SG/SF at power forward: one away from SF.
  assert.equal(penaltyForSlot(["SG", "SF"], 3), 2);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("any of a player's positions is a free fit", () => {
  for (const [slot, pos] of Array.from(["PG", "SG", "SF", "PF", "C"].entries())) {
    assert.equal(
      penaltyForSlot(
        ["PG", pos, "C"].filter((x, i, a) => a.indexOf(x) === i),
        slot,
      ),
      0,
      pos,
    );
  }
});

// ── Invalid input ───────────────────────────────────────────────────

test("a position the game doesn't know is skipped beside one it knows", () => {
  assert.equal(penaltyForSlot(["G-F", "C"], 0), 12);
});

test("a slot outside the five, or only positions the game doesn't know, cost nothing", () => {
  assert.equal(penaltyForSlot(["C"], 5), 0);
  assert.equal(penaltyForSlot(["C"], -1), 0);
  assert.equal(penaltyForSlot(["G-F"], 0), 0);
  assert.equal(penaltyForSlot([], 4), 0);
});
