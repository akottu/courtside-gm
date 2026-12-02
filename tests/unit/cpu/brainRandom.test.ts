// The CPU brain's private randomness (src/domain/cpu/cpuBrain.ts): hash (FNV-1a),
// uniform and gauss (a fixed number per key) and stream (a seeded sequence).
// The brain and groupBrain use them so thinking never touches the game's
// seeded streams. Sad / invalid: n/a, pure functions of keys the brain builds.
// (One file for these four helpers: each is a line or two and they are tested
// as one family.)
import assert from "node:assert/strict";
import { test } from "node:test";
import { gauss, hash, stream, uniform } from "@/domain/cpu/cpuBrain";

test("hash is 32-bit FNV-1a: the empty string is its offset basis, 'a' is 0xe40c292c", () => {
  assert.equal(hash(""), 0x811c9dc5);
  assert.equal(hash("a"), 0xe40c292c);
  assert.equal(hash("foobar"), 0xbf9cf968);
});

test("uniform is a fixed number strictly between 0 and 1 for each key, spread evenly", () => {
  const xs = Array.from({ length: 2000 }, (_, i) => uniform(`k${i}`));
  assert.ok(xs.every((x) => x > 0 && x < 1));
  assert.equal(uniform("same"), uniform("same"));
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  assert.ok(Math.abs(mean - 0.5) < 0.03, `${mean}`);
});

test("gauss is a fixed standard normal number per key: mean about 0, spread about 1", () => {
  const xs = Array.from({ length: 2000 }, (_, i) => gauss(`g${i}`));
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  assert.ok(Math.abs(mean) < 0.08 && Math.abs(sd - 1) < 0.08, `mean ${mean}, sd ${sd}`);
  assert.equal(gauss("same"), gauss("same"));
});

test("stream gives the same sequence for the same seed, a different one for another, all in [0, 1)", () => {
  const take = (seed: number) => {
    const next = stream(seed);
    return Array.from({ length: 50 }, () => next());
  };
  assert.deepEqual(take(7), take(7));
  assert.notDeepEqual(take(7), take(8));
  assert.ok(take(7).every((x) => x >= 0 && x < 1));
  assert.equal(new Set(take(7)).size, 50);
});
