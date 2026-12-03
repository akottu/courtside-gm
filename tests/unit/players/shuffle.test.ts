/**
 * Action: a seeded shuffle (shuffle, used by pool draws, group drafts,
 * missions, daily themes and Package Deal): the same items in an order that
 * follows the seed, leaving the list it was given alone.
 *
 * Sad path: none, nothing is refused. Invalid input: none, lists come from code.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { shuffle } from "@/domain/players/categories";
import { withSeed } from "@/domain/rng";

const ITEMS = Array.from({ length: 20 }, (_, i) => i);

test("a shuffle has exactly the same items", () => {
  const out = withSeed("shuffle-a", () => shuffle(ITEMS));
  assert.deepEqual(
    [...out].sort((a, b) => a - b),
    ITEMS,
  );
});

test("the same seed gives the same order", () => {
  assert.deepEqual(
    withSeed("shuffle-b", () => shuffle(ITEMS)),
    withSeed("shuffle-b", () => shuffle(ITEMS)),
  );
});

test("the order changes: across ten seeds, every item lands somewhere other than its start", () => {
  const moved = new Set<number>();
  for (let s = 0; s < 10; s++) {
    const out = withSeed(`shuffle-${s}`, () => shuffle(ITEMS));
    out.forEach((v, i) => v !== i && moved.add(v));
  }
  assert.equal(moved.size, ITEMS.length);
});

test("different streams of one seed give different orders", () => {
  const a = withSeed("shuffle-c", () => shuffle(ITEMS, "pool"));
  const b = withSeed("shuffle-c", () => shuffle(ITEMS, "other"));
  assert.notDeepEqual(a, b);
});

test("across 300 seeds every item lands in every position at least once (no position is out of reach)", () => {
  const seen = ITEMS.map(() => new Set<number>());
  for (let s = 0; s < 300; s++) {
    withSeed(`spread-${s}`, () => shuffle(ITEMS)).forEach((v, i) => seen[v].add(i));
  }
  seen.forEach((positions, item) => assert.equal(positions.size, ITEMS.length, `item ${item}`));
});

test("the list passed in isn't changed", () => {
  const list = [...ITEMS];
  withSeed("shuffle-d", () => shuffle(list));
  assert.deepEqual(list, ITEMS);
});

test("an empty list and a one-item list come back as they are", () => {
  assert.deepEqual(
    withSeed("shuffle-e", () => shuffle([])),
    [],
  );
  assert.deepEqual(
    withSeed("shuffle-e", () => shuffle(["x"])),
    ["x"],
  );
});
