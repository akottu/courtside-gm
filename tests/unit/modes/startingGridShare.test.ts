// The Starting Five Grid share line (gridShare; src/domain/modes/startingGrid.ts).
// Invalid input: n/a, it takes the board the game built.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gridShare } from "@/domain/modes/startingGrid";

test("today's share line has the day, the count and the grid as squares", () => {
  const line = gridShare(
    [
      [1, null, 3],
      [null, null, null],
      [7, 8, 9],
    ],
    "2027-01-01",
  );
  assert.equal(line, "Courtside GM · Starting Five Grid · 2027-01-01\n5/9\n🟩⬜🟩\n⬜⬜⬜\n🟩🟩🟩");
});

test("a practice grid's share line has no day", () => {
  const line = gridShare(
    [
      [null, null, null],
      [null, null, null],
      [null, null, null],
    ],
    null,
  );
  assert.ok(line.startsWith("Courtside GM · Starting Five Grid\n0/9"));
});
