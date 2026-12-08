// Who a CPU pictures across the table before it has read them (pictured and
// opponentModel's prior, src/domain/cpu/cpuBrain.ts): a strategy's oppStar and
// oppGreed, else an even-handed bidder like itself.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_STRATEGY, opponentModel, pictured } from "@/domain/cpu/cpuBrain";

const NO_READ = { bias: 0, tilt: 0, spread: 0, weight: 0 };

test("a strategy that pictures star-chasers imagines an opponent leaning on stars", () => {
  const p = pictured({ ...DEFAULT_STRATEGY, guess: 0.4, oppStar: 1.2, oppGreed: 0.7 });
  assert.equal(p.star, 1.2);
  assert.equal(p.greed, 0.7);
  assert.equal(p.guess, 0.4);
});

test("with nothing read yet, the opponent it imagines is the one it pictures; a full read replaces it", () => {
  const prior = pictured({ ...DEFAULT_STRATEGY, oppStar: 1, oppGreed: 0.8 });
  const unread = opponentModel(NO_READ, 1, 0.5, prior);
  assert.equal(unread.star, 1);
  assert.equal(unread.greed, 0.8);
  const read = opponentModel({ bias: 0, tilt: -0.5, spread: 0.3, weight: 1 }, 1, 0.5, prior);
  assert.ok(Math.abs(read.star - -0.5) < 1e-9, `star ${read.star}`);
  assert.ok(Math.abs(read.greed - 1) < 1e-9, `greed ${read.greed}`);
});

test("a strategy without oppStar or oppGreed pictures an even-handed bidder", () => {
  const p = pictured(DEFAULT_STRATEGY);
  assert.equal(p.star, 0);
  assert.equal(p.greed, 1);
});
