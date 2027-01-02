/**
 * Tooling: the ratchet (scripts/measures/ratchet.ts) judges a measure against its limit in measures.json.
 * A measure worse than its limit fails, one better by a step must have its limit moved, and writing never lowers a
 * limit. Not behavior tests of the game.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { judge, limitFor, ratchetLimits, type Measure } from "../../../scripts/measures/ratchet";

const coverage = (current: number): Measure => ({
  name: "coverage.x.lines",
  current,
  direction: "floor",
  unit: "percent",
});
const clones = (current: number): Measure => ({
  name: "duplication.clones",
  current,
  direction: "ceiling",
  unit: "count",
});

test("coverage at or within a step above its floor is ok", () => {
  assert.equal(judge(coverage(90.0), 90).status, "ok");
  assert.equal(judge(coverage(90.09), 90).status, "ok");
});

test("coverage below its floor is worse, even by a hundredth of a point", () => {
  assert.equal(judge(coverage(89.99), 90).status, "worse");
});

test("coverage a tenth of a point over its floor is better, and --write would raise the floor to it (rounded down)", () => {
  const v = judge(coverage(90.17), 90);
  assert.equal(v.status, "better");
  assert.equal(v.next, 90.1);
});

test("a count under its ceiling is better by one and would lower the ceiling to it; at the ceiling it's ok", () => {
  assert.deepEqual([judge(clones(237), 238).status, judge(clones(237), 238).next], ["better", 237]);
  assert.equal(judge(clones(238), 238).status, "ok");
});

test("a count over its ceiling is worse", () => {
  assert.equal(judge(clones(239), 238).status, "worse");
});

test("a measure with no limit yet is new and starts at its current value, rounded the safe way", () => {
  const floor = judge(coverage(43.05), undefined);
  const ceiling = judge({ ...coverage(3.02), direction: "ceiling" }, undefined);
  assert.deepEqual([floor.isNew, floor.status, floor.next], [true, "better", 43]);
  assert.equal(ceiling.next, 3.1);
});

test("a measurement that isn't a number (a broken count) is worse, never ok", () => {
  assert.equal(judge(coverage(Number.NaN), 90).status, "worse");
  assert.equal(judge(clones(Number.POSITIVE_INFINITY), 238).status, "worse");
});

test("rounding survives float noise: 42.9999999999 floors to 43 and 3.0000000001 ceils to 3, not a step past", () => {
  assert.equal(limitFor(42.9999999999, "floor", 0.1), 43);
  assert.equal(limitFor(3.0000000001, "ceiling", 0.1), 3);
});

test("writing the limits moves the ones that got better and keeps the old limit of one that got worse", () => {
  const steady = { ...coverage(90.05), name: "coverage.y.lines" };
  const limits = ratchetLimits([judge(coverage(91.26), 90), judge(clones(240), 238), judge(steady, 90)]);
  assert.deepEqual(limits, { "coverage.x.lines": 91.2, "duplication.clones": 238, "coverage.y.lines": 90 });
});

test("a measure with noise is neither worse nor better within it: coverage can move 0.1 between runs of the same code", () => {
  const noisy = (current: number): Measure => ({ ...coverage(current), noise: 0.1 });
  assert.deepEqual(
    [89.95, 89.9, 90.19].map((c) => judge(noisy(c), 90).status),
    ["ok", "ok", "ok"],
  );
  assert.equal(judge(noisy(89.89), 90).status, "worse");
  assert.equal(judge(noisy(90.2), 90).status, "better");
});

test("writing keeps the limit of a measure that's within it, even when its value rounds below the limit", () => {
  const noisy: Measure = { ...coverage(88.05), noise: 0.1 };
  assert.deepEqual(ratchetLimits([judge(noisy, 88.1)]), { "coverage.x.lines": 88.1 });
  assert.deepEqual(ratchetLimits([judge({ ...clones(237), noise: 0 }, 237)]), { "duplication.clones": 237 });
});
