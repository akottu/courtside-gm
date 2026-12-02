// The open slots a player fits with no penalty: optimalOpenSlots
// (src/domain/draft/draft.ts); group drafts offer these first.
// Invalid input: n/a, positions come from player data and the roster from the engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { optimalOpenSlots } from "@/domain/draft/draft";
import { getDraftRules } from "@/domain/draft/draftRules";
import { madeUpPlayer } from "../../helpers/draft";
import { won } from "../../helpers/coreCpu";

const filledAt = (size: number, slots: number[]) =>
  Array.from({ length: size }, (_, i) => (slots.includes(i) ? won(madeUpPlayer(80, ["SF"])) : null));

test("every open slot at one of his positions, and only those", () => {
  assert.deepEqual(optimalOpenSlots(["PG", "SG", "SF"], filledAt(5, [1])), [0, 2]);
});

test("Blacktop's rules: a small forward fits the wing slot", () => {
  assert.deepEqual(optimalOpenSlots(["SF"], filledAt(3, []), getDraftRules("blacktop")), [1]);
});

test("with his positions taken there is no free fit", () => {
  assert.deepEqual(optimalOpenSlots(["C"], filledAt(5, [4])), []);
});
