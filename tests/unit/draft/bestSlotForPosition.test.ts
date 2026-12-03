// Where a won player is seated: bestSlotForPosition (src/domain/draft/draft.ts).
// Every pick and free transfer is auto-placed in the open slot that costs him
// the least position penalty; a tie is broken at random (seeded) in the
// standard game and by the lowest slot in Full GM. Also used by group drafts
// and the career page.
// Invalid input: n/a, positions come from player data and the roster from the engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bestSlotForPosition } from "@/domain/draft/draft";
import { getDraftRules } from "@/domain/draft/draftRules";
import { withSeed } from "@/domain/rng";
import type { Roster } from "@/domain/types";
import { madeUpPlayer } from "../../helpers/draft";
import { won } from "../../helpers/coreCpu";

const open = (size = 5): Roster => Array(size).fill(null);
const taken = (size: number, slots: number[]): Roster =>
  Array.from({ length: size }, (_, i) => (slots.includes(i) ? won(madeUpPlayer(80, ["SF"])) : null));

// ── Happy ───────────────────────────────────────────────────────────

test("a player goes to his own position's slot when it's open", () => {
  assert.equal(bestSlotForPosition(["C"], open()), 4);
  assert.equal(bestSlotForPosition(["SF", "PF"], taken(5, [2])), 3);
});

test("with his positions taken he goes to the nearest open slot", () => {
  // A point guard with PG and SG taken: SF (5 off) beats PF (8) and C (12).
  assert.equal(bestSlotForPosition(["PG"], taken(5, [0, 1])), 2);
});

test("an equal choice is a seeded coin flip in the standard game: both slots get used across seeds", () => {
  const picks = Array.from({ length: 20 }, (_, k) =>
    withSeed(`bsp:${k}`, () => bestSlotForPosition(["PG", "SG"], open())),
  );
  assert.deepEqual(Array.from(new Set(picks)).sort(), [0, 1]);
  assert.deepEqual(
    Array.from({ length: 20 }, (_, k) => withSeed(`bsp:${k}`, () => bestSlotForPosition(["PG", "SG"], open()))),
    picks,
  );
});

test("Full GM breaks an equal choice by the lowest slot, so the bench fills top-down", () => {
  const gm = getDraftRules("full-gm");
  // Starters taken: every bench slot is an equal fit for a forward.
  const roster = taken(13, [0, 1, 2, 3, 4]);
  for (let k = 0; k < 5; k++)
    assert.equal(
      withSeed(`bsp-gm:${k}`, () => bestSlotForPosition(["SF"], roster, gm)),
      5,
    );
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a full roster has no slot for him: -1", () => {
  assert.equal(bestSlotForPosition(["PG"], taken(5, [0, 1, 2, 3, 4])), -1);
});

test("when only a bad fit is left he still gets it: a center into the last open slot, point guard", () => {
  assert.equal(bestSlotForPosition(["C"], taken(5, [1, 2, 3, 4])), 0);
});
