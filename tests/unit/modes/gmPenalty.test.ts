/** gmPenalty: rating a Full GM player loses in his slot (starters by position; the bench never). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { gmPenalty } from "@/domain/modes/fullGm";

test("a starter in his natural slot pays nothing", () => {
  ["PG", "SG", "SF", "PF", "C"].forEach((pos, slot) => assert.equal(gmPenalty([pos], slot), 0, pos));
});

test("a starter pays 2, 5, 8, 12 for one to four positions away", () => {
  assert.deepEqual(
    ["SG", "SF", "PF", "C"].map((pos) => gmPenalty([pos], 0)),
    [2, 5, 8, 12],
  );
});

test("a starter's nearest listed position counts, whatever order they're listed in", () => {
  assert.equal(gmPenalty(["C", "SG"], 0), 2);
  assert.equal(gmPenalty(["SG", "C"], 0), 2);
});

test("the bench (slots 6 to 13) never pays a position penalty", () => {
  for (let slot = 5; slot < 13; slot++) assert.equal(gmPenalty(["C"], slot), 0, `slot ${slot}`);
});

test("a starter with no known position pays the most", () => {
  assert.equal(gmPenalty(["XX"], 2), 12);
  assert.equal(gmPenalty([], 2), 12);
});
