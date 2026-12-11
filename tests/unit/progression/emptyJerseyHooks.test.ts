// The locker's empty hooks (emptyJerseyHooks, src/domain/progression/lockerSlots.ts): blank tiles after
// the jerseys so their last row is full in rows of 4 (phone) and 8 (wider).
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyJerseyHooks } from "@/domain/progression/lockerSlots";

test("a ragged last row gets just enough hooks to fill it at both widths", () => {
  assert.deepEqual([217, 221, 223].map(emptyJerseyHooks), [7, 3, 1]);
});

test("jerseys that already fill their rows get no hooks", () => {
  assert.deepEqual([0, 8, 216].map(emptyJerseyHooks), [0, 0, 0]);
});
