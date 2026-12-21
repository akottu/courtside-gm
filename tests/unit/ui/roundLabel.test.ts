// A bracket round's name (roundLabel in src/components/results/BracketView): in full over a desktop column, short
// on a phone's tab, so four tabs fit the same width.
import assert from "node:assert/strict";
import { test } from "node:test";
import { roundLabel } from "@/components/results/BracketView";

const names = (total: number, short: boolean) => Array.from({ length: total }, (_, i) => roundLabel(total, i, short));

test("a 16-team bracket: in full on desktop, short on a phone's tabs", () => {
  assert.deepEqual(names(4, false), ["Round of 16", "Quarterfinals", "Semifinals", "Final"]);
  assert.deepEqual(names(4, true), ["Rd of 16", "Quarters", "Semis", "Final"]);
});

test("a smaller bracket starts later; a bigger one names its first rounds by size", () => {
  assert.deepEqual(names(2, true), ["Semis", "Final"]);
  assert.deepEqual(names(5, true), ["Rd of 32", "Rd of 16", "Quarters", "Semis", "Final"]);
});

test("every short name fits a phone's tab: nine characters or fewer", () => {
  for (const n of names(6, true)) assert.ok(n.length <= 9, n);
});
