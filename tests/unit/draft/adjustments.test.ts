// A player's adjustments as a row shows them (src/domain/draft/adjustments.ts): the list (out of position,
// chemistry, the mode's own) and its net, written signed.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHEMISTRY,
  COACH,
  netAdjustment,
  OUT_OF_POSITION,
  playerAdjustments,
  signed,
} from "@/domain/draft/adjustments";

// ── Happy ────────────────────────────────────────────────────────────

test("three spots out of position, a pair of teammates and a coach's lift: listed in that order, net -0.5", () => {
  const list = playerAdjustments({ penalty: 5, chemistry: 2, extra: [{ label: COACH, amount: 2.5 }] });
  assert.deepEqual(list, [
    { label: OUT_OF_POSITION, amount: -5 },
    { label: CHEMISTRY, amount: 2 },
    { label: COACH, amount: 2.5 },
  ]);
  assert.equal(netAdjustment(list), -0.5);
  assert.equal(signed(netAdjustment(list)), "−0.5");
});

test("a bonus is written with a plus, a penalty with a minus sign", () => {
  assert.equal(signed(3), "+3");
  assert.equal(signed(-2), "−2");
  assert.equal(signed(1.5), "+1.5");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("in position with no teammates: nothing listed, net 0", () => {
  const list = playerAdjustments({ penalty: 0, chemistry: 0 });
  assert.deepEqual(list, []);
  assert.equal(netAdjustment(list), 0);
  assert.equal(signed(0), "0");
});

test("a penalty and a bonus that cancel are both listed, net 0", () => {
  const list = playerAdjustments({ penalty: 2, chemistry: 2 });
  assert.equal(list.length, 2);
  assert.equal(netAdjustment(list), 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("missing numbers count as none, and floating-point sums come out to a tenth", () => {
  assert.deepEqual(playerAdjustments({}), []);
  const list = playerAdjustments({
    extra: [
      { label: "a", amount: 0.1 },
      { label: "b", amount: 0.2 },
    ],
  });
  assert.equal(netAdjustment(list), 0.3);
});
