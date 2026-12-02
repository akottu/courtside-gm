// A draw from a named stream: random (src/domain/rng.ts). Seeded draws are
// tested in withSeed.test.ts; this file holds the unseeded path (a normal game
// draws from Math.random) and the range of seeded draws.
// Invalid input: n/a, the stream is a name the code builds.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { random, withSeed } from "@/domain/rng";

test("seeded draws are always in [0, 1) and never all the same", () => {
  const xs = withSeed("rnd", () => Array.from({ length: 500 }, () => random("s")));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  assert.ok(new Set(xs).size > 490);
});

test("with no seed set, a draw is Math.random's, whatever the stream name", () => {
  const fake = mock.method(Math, "random", () => 0.25);
  try {
    assert.deepEqual([random("pool"), random("flip:7")], [0.25, 0.25]);
    assert.equal(fake.mock.callCount(), 2);
  } finally {
    fake.mock.restore();
  }
});

test("with a seed set, Math.random is never used", () => {
  const fake = mock.method(Math, "random", () => 0.25);
  try {
    withSeed("rnd-no-math", () => random("pool"));
    assert.equal(fake.mock.callCount(), 0);
  } finally {
    fake.mock.restore();
  }
});
