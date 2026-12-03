// The slot chosen when a placement countdown runs out: pickSlotFromOptions
// (src/domain/draft/draft.ts), the least-penalty slot among the options
// offered (bots, the match engine, the playoff-run page).
// Invalid input: n/a, the options are the slots the engine offered.
import assert from "node:assert/strict";
import { test } from "node:test";
import { pickSlotFromOptions } from "@/domain/draft/draft";
import { getDraftRules } from "@/domain/draft/draftRules";
import { withSeed } from "@/domain/rng";

test("the least-penalty slot among the options, even if a better slot exists outside them", () => {
  // A center offered PG, SG and PF: PF (2 off) is the best of these.
  assert.equal(pickSlotFromOptions(["C"], [0, 1, 3]), 3);
});

test("an equal choice is a seeded coin flip in the standard game and the lowest slot in Full GM", () => {
  const both = Array.from({ length: 20 }, (_, k) =>
    withSeed(`psfo:${k}`, () => pickSlotFromOptions(["PG", "SG"], [0, 1])),
  );
  assert.deepEqual(Array.from(new Set(both)).sort(), [0, 1]);
  assert.equal(pickSlotFromOptions(["SF"], [9, 6, 7], getDraftRules("full-gm")), 6);
});

test("a single option is taken whatever it costs", () => {
  assert.equal(pickSlotFromOptions(["C"], [0]), 0);
});
