// The series score as saved and shown: formatSeriesResult (src/domain/gameRecord.ts),
// winner first whoever won it.
// Invalid input: n/a, the series comes from the simulation.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSeriesResult } from "@/domain/gameRecord";

const series = (userWins: number, cpuWins: number) => ({
  games: [],
  userWins,
  cpuWins,
  winner: (userWins > cpuWins ? "user" : "cpu") as "user" | "cpu",
});

test("a user win is written user's wins first", () => {
  assert.equal(formatSeriesResult(series(4, 3)), "4-3");
});

test("a loss is still written winner first", () => {
  assert.equal(formatSeriesResult(series(0, 4)), "4-0");
});
