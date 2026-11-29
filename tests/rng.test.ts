import { test } from "node:test";
import assert from "node:assert/strict";
import { currentSeed, random, seedBrowserGame, withSeed } from "@/domain/rng";

test("withSeed draws the same numbers for the same seed", () => {
  const a = withSeed("s1", () => [random("x"), random("x"), random("y")]);
  const b = withSeed("s1", () => [random("x"), random("x"), random("y")]);
  assert.deepEqual(a, b);
  assert.notDeepEqual(
    a,
    withSeed("s2", () => [random("x"), random("x"), random("y")]),
  );
});

test("withSeed puts back the seed that was there before, even when nested", () => {
  assert.equal(currentSeed(), null);
  withSeed("outer", () => {
    const first = random("x");
    withSeed("inner", () => assert.equal(currentSeed(), "inner"));
    assert.equal(currentSeed(), "outer");
    // The outer streams carry on where they were, not from the start.
    assert.notEqual(random("x"), first);
  });
  assert.equal(currentSeed(), null);
});

test("withSeed puts the seed back when fn throws", () => {
  assert.throws(() =>
    withSeed("boom", () => {
      throw new Error("x");
    }),
  );
  assert.equal(currentSeed(), null);
});

test("withSeed refuses async work, so a seed can't leak across an await", () => {
  // The type rejects an async fn; a cast gets past it, and then it throws.
  const asyncFn = (async () => random("x")) as unknown as () => never;
  assert.throws(() => withSeed("leak", asyncFn), /promise/);
  assert.equal(currentSeed(), null);
});

test("seedBrowserGame does nothing on the server", () => {
  assert.equal(typeof window, "undefined");
  seedBrowserGame("page-seed");
  assert.equal(currentSeed(), null);
});
