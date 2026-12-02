// Which slots a roster has open: openSlotIndexes (src/domain/draft/draft.ts),
// used by placement, the CPU brain and group drafts.
// Invalid input: n/a, the roster comes from the draft engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openSlotIndexes } from "@/domain/draft/draft";
import { madeUpPlayer } from "../../helpers/draft";
import { won } from "../../helpers/coreCpu";

const filledAt = (size: number, slots: number[]) =>
  Array.from({ length: size }, (_, i) => (slots.includes(i) ? won(madeUpPlayer(80, ["SF"])) : null));

test("the empty slots' indexes, lowest first", () => {
  assert.deepEqual(openSlotIndexes(filledAt(5, [1, 3])), [0, 2, 4]);
});

test("a full roster has no open slots", () => {
  assert.deepEqual(openSlotIndexes(filledAt(3, [0, 1, 2])), []);
});
