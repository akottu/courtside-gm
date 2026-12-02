// The inverse normal the CPU brain uses to spread imagined bids and jitter its
// look-ahead: normalQuantile (src/domain/cpu/cpuBrain.ts, Acklam's
// approximation). Also used by groupBrain.
// Sad: n/a, a pure formula. Invalid input: n/a, every caller clamps p into (0, 1).
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalQuantile } from "@/domain/cpu/cpuBrain";

const close = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test("known values in the middle: the median is 0, 97.5% is 1.96, 84.13% is 1, 2.5% is -1.96", () => {
  close(normalQuantile(0.5), 0);
  close(normalQuantile(0.975), 1.959964);
  close(normalQuantile(0.025), -1.959964);
  close(normalQuantile(0.8413447), 1, 1e-5);
});

test("in the middle it is symmetric and rising", () => {
  for (const p of [0.03, 0.2, 0.4]) close(normalQuantile(p), -normalQuantile(1 - p));
  assert.ok(normalQuantile(0.3) < normalQuantile(0.31));
});

test(
  "in the tails (under 2.425% or over 97.575%) the sign is right: 0.1% is -3.09 and 99.9% is +3.09",
  { todo: "violations.md: normalQuantile has the wrong sign in the tails" },
  () => {
    close(normalQuantile(0.001), -3.090232);
    close(normalQuantile(0.999), 3.090232);
    close(normalQuantile(0.01), -2.326348);
    // Rising across the branch boundary.
    assert.ok(normalQuantile(0.0242) < normalQuantile(0.0243));
  },
);
