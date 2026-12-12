// The locker's empty hooks (emptyHooks, src/domain/progression/lockerSlots.ts): blank tiles after a
// grid's items so its last row is full on a phone and on a wider screen (jerseys and rings in rows of 4
// and 8, name colors and courts in rows of 2 and 4).
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyHooks } from "@/domain/progression/lockerSlots";

test("a ragged last row gets just enough hooks to fill it at both widths", () => {
  assert.deepEqual(
    [217, 221, 223].map((n) => emptyHooks("jersey", n)),
    [7, 3, 1],
  );
  assert.deepEqual(
    [13, 30, 31].map((n) => emptyHooks("color", n)),
    [3, 2, 1],
  );
});

test("items that already fill their rows get no hooks", () => {
  assert.deepEqual(
    [0, 8, 216].map((n) => emptyHooks("ring", n)),
    [0, 0, 0],
  );
  assert.equal(emptyHooks("court", 8), 0);
});
