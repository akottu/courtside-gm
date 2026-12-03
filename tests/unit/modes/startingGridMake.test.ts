// Making a Starting Five Grid (makeGrid, squareAnswers, poolMembers,
// dailyGridSeed; src/domain/modes/startingGrid.ts): team pools down the side,
// other pools across, every square with a fair number of answers.
// Invalid input: n/a, the seed is any string and the pools are the shipped ones.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dailyGridSeed,
  GRID_COL_POOLS,
  GRID_MAX_ANSWERS,
  GRID_MIN_ANSWERS,
  GRID_ROW_POOLS,
  GRID_SIZE,
  makeGrid,
  poolMembers,
  squareAnswers,
} from "@/domain/modes/startingGrid";
import { getPoolEntries } from "@/domain/players/pools";

const DAYS = Array.from({ length: 20 }, (_, i) => dailyGridSeed(`2027-01-${String(i + 1).padStart(2, "0")}`));
const GRIDS = DAYS.map(makeGrid);

// ── Happy ────────────────────────────────────────────────────────────

test("a day's grid is the same every time, and the next day's is different", () => {
  assert.deepEqual(makeGrid(DAYS[0]), GRIDS[0]);
  assert.notDeepEqual(makeGrid(DAYS[1]), GRIDS[0]);
  assert.equal(dailyGridSeed("2027-01-01"), "grid-2027-01-01");
});

test("rows are three different team pools; columns three different other pools", () => {
  for (const g of GRIDS) {
    assert.equal(new Set(g.rows).size, GRID_SIZE);
    assert.equal(new Set(g.cols).size, GRID_SIZE);
    assert.ok(g.rows.every((r) => GRID_ROW_POOLS.includes(r) && r.endsWith("-legends")));
    assert.ok(g.cols.every((c) => GRID_COL_POOLS.includes(c)));
  }
});

test("every square has between the minimum and maximum number of answers", () => {
  for (const g of GRIDS)
    for (const r of g.rows)
      for (const c of g.cols) {
        const n = squareAnswers(r, c).length;
        assert.ok(n >= GRID_MIN_ANSWERS && n <= GRID_MAX_ANSWERS, `${r} × ${c}: ${n}`);
      }
});

test("a square's answers are exactly the players with a season in both pools", () => {
  const [r, c] = ["lakers-legends", "all-stars"];
  const inBoth = new Set(getPoolEntries(r).map((e) => e.playerId));
  const expected = Array.from(new Set(getPoolEntries(c).map((e) => e.playerId)))
    .filter((id) => inBoth.has(id))
    .sort();
  assert.deepEqual([...squareAnswers(r, c)].sort(), expected);
  assert.ok(poolMembers(r).size > 0);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("never two jersey numbers in one grid (their squares run small)", () => {
  for (const g of GRIDS) assert.ok(g.cols.filter((c) => c.startsWith("jersey-")).length <= 1, g.cols.join(","));
});

test("a pool nobody shares has no answers with it", () => {
  assert.deepEqual(squareAnswers("lakers-legends", "no-such-pool"), []);
  assert.equal(poolMembers("no-such-pool").size, 0);
});
