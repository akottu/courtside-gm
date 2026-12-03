/** withSeed: runs work with seeded randomness, then puts back whatever seed was there before. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { currentSeed, random, withSeed } from "@/domain/rng";

const draws = () => [random("x"), random("x"), random("y")];

test("the same seed draws the same numbers", () => {
  assert.deepEqual(withSeed("s1", draws), withSeed("s1", draws));
});

test("a different seed draws different numbers", () => {
  assert.notDeepEqual(withSeed("s1", draws), withSeed("s2", draws));
});

test("streams are keyed by name, so one stream's draws don't shift another's", () => {
  const yAlone = withSeed("s1", () => random("y"));
  const yAfterX = withSeed("s1", () => {
    random("x");
    random("x");
    return random("y");
  });
  assert.equal(yAfterX, yAlone);
});

test("a nested seed is put back when it ends, and the outer streams carry on where they were", () => {
  assert.equal(currentSeed(), null);
  withSeed("outer", () => {
    const first = random("x");
    withSeed("inner", () => assert.equal(currentSeed(), "inner"));
    assert.equal(currentSeed(), "outer");
    assert.notEqual(random("x"), first);
  });
  assert.equal(currentSeed(), null);
});

test("the seed is put back when the work throws", () => {
  assert.throws(
    () =>
      withSeed("boom", () => {
        throw new Error("x");
      }),
    /^Error: x$/,
  );
  assert.equal(currentSeed(), null);
});

test("async work is refused, so a seed can't leak across an await", () => {
  // The type rejects an async fn; a cast gets past it, and then it throws.
  const asyncFn = (async () => random("x")) as unknown as () => never;
  assert.throws(() => withSeed("leak", asyncFn), /promise/);
  assert.equal(currentSeed(), null);
});
