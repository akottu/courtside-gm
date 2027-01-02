/** deficitBudget: the short side's budget in a Deficit game, drawn from the match seed. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { deficitBudget } from "@/domain/modes/deficit";
import { withSeed } from "@/domain/rng";
import { seeds } from "../../helpers/draft";

test("every amount from $10 to $20 comes up, and nothing outside it", () => {
  const seen = new Set(seeds("deficit", 200).map((s) => withSeed(s, deficitBudget)));
  assert.deepEqual(
    Array.from(seen).sort((a, b) => a - b),
    [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  );
});

test("the same seed gives the same short budget", () => {
  assert.equal(withSeed("deficit-x", deficitBudget), withSeed("deficit-x", deficitBudget));
});
