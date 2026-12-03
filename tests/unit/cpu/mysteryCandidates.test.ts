// Who the hidden player could be, given the hints (matching in
// src/domain/cpu/mysteryBrain.ts): the Mystery CPU's picture of the player
// up and its choice of hints both start from this.
import assert from "node:assert/strict";
import { test } from "node:test";
import { matching } from "@/domain/cpu/mysteryBrain";
import { revealHint, type HintType } from "@/domain/modes/mystery";
import { POOL } from "../../helpers/cpu";

test("each hint narrows the pool to the players who share that fact with the real one", () => {
  const real = POOL[5];
  for (const h of ["position", "era", "team", "tier", "rating"] as HintType[]) {
    const fits = matching(POOL, real, [h]);
    assert.ok(fits.length >= 1 && fits.length < POOL.length, `${h} narrows to ${fits.length}`);
    for (const p of fits) assert.deepEqual(revealHint(p, h)[h], revealHint(real, h)[h], h);
  }
});

test("two hints narrow to the players who share both facts", () => {
  const real = POOL[5];
  const both = matching(POOL, real, ["position", "tier"]);
  assert.deepEqual(both, matching(matching(POOL, real, ["position"]), real, ["tier"]));
  assert.ok(both.length <= matching(POOL, real, ["position"]).length);
});

test("with no hints every candidate could be the player", () => {
  assert.deepEqual(matching(POOL, POOL[5], []), POOL);
});

test("hints nobody in the candidate list fits leave the whole list rather than nobody", () => {
  // The real player isn't among these candidates and none of them shares his exact rating.
  const real = POOL[5];
  const others = POOL.filter((p) => p.rating !== real.rating);
  assert.deepEqual(matching(others, real, ["rating"]), others);
});
