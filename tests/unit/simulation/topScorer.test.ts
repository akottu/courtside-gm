/** topScorer: the player who scored most for one side in one game. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { topScorer, type TeamBox } from "@/domain/simulation/boxScore";

const box = (lines: [string, number][]): TeamBox => ({
  lines: lines.map(([name, pts]) => ({ name, slot: "PG", pts, reb: 0, ast: 0 })),
  quarters: null,
  pts: lines.reduce((a, [, p]) => a + p, 0),
  reb: 0,
  ast: 0,
});

test("the line with the most points is the top scorer", () => {
  assert.equal(
    topScorer(
      box([
        ["A", 12],
        ["B", 31],
        ["C", 20],
      ]),
    )?.name,
    "B",
  );
});

test("on a tie the first listed player keeps it", () => {
  assert.equal(
    topScorer(
      box([
        ["A", 20],
        ["B", 20],
      ]),
    )?.name,
    "A",
  );
});

test("a team with no lines has no top scorer", () => {
  assert.equal(topScorer(box([])), null);
});
