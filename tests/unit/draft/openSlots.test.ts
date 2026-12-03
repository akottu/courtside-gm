// How many slots a roster has open: openSlots (src/domain/draft/draft.ts).
// The match page, the draft board and group drafts show and check it.
// Invalid input: n/a, the roster comes from the draft engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openSlots } from "@/domain/draft/draft";
import { madeUpPlayer } from "../../helpers/draft";
import { won } from "../../helpers/coreCpu";

const filledAt = (size: number, slots: number[]) =>
  Array.from({ length: size }, (_, i) => (slots.includes(i) ? won(madeUpPlayer(80, ["SF"])) : null));

test("each empty slot counts, wherever it is", () => {
  assert.equal(openSlots(filledAt(5, [0, 3])), 3);
  assert.equal(openSlots(filledAt(13, [12])), 12);
});

test("a full roster has none open, and a roster with no slots has none", () => {
  assert.equal(openSlots(filledAt(5, [0, 1, 2, 3, 4])), 0);
  assert.equal(openSlots([]), 0);
});
