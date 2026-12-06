// A level's habits from its sharpness: skillAt (src/domain/cpu/cpuBrain.ts).
// 0 is hopeless, 1 the brain at its best; under 0.35 there's no look-ahead and
// the beginner's rush on early players. The CPU tuning scripts pass arbitrary values.
import assert from "node:assert/strict";
import { test } from "node:test";
import { skillAt } from "@/domain/cpu/cpuBrain";
import { LUX_REACH_SHARPEST } from "@/domain/modes/luxuryTax";

// ── Happy ───────────────────────────────────────────────────────────

test("at full sharpness it judges players exactly, bids exactly, looks ahead the most and never rushes", () => {
  assert.deepEqual(skillAt(1), { eye: 0, waste: 0, samples: 16, rush: 0, reach: LUX_REACH_SHARPEST });
});

test("from 0.35 up it looks ahead, with more imagined bids the sharper it is", () => {
  assert.equal(skillAt(0.35).samples, 4);
  assert.ok(skillAt(0.7).samples > skillAt(0.4).samples);
  assert.equal(skillAt(0.35).rush, 0);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("below 0.35 it doesn't look ahead and rushes; at 0 it misjudges by 16 points and rushes the most", () => {
  assert.deepEqual([skillAt(0.34).samples, skillAt(0.34).rush > 0], [0, true]);
  const hopeless = skillAt(0);
  assert.deepEqual([hopeless.eye, hopeless.waste, hopeless.samples], [16, 1.1, 0]);
  assert.ok(Math.abs(hopeless.rush - 1.6) < 1e-12);
});

// ── Invalid input ───────────────────────────────────────────────────

test("sharpness outside 0 to 1 is clamped", () => {
  assert.deepEqual(skillAt(-3), skillAt(0));
  assert.deepEqual(skillAt(7), skillAt(1));
});
