// A player's adjustments as a row shows them (src/domain/draft/adjustments.ts): the list (out of position,
// chemistry, the mode's own) and its net, written signed, to the nearest whole point.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHEMISTRY,
  COACH,
  netAdjustment,
  OUT_OF_POSITION,
  playerAdjustments,
  signed,
  wholePoints,
} from "@/domain/draft/adjustments";

// ── Happy ────────────────────────────────────────────────────────────

test("out of position, a pair of teammates and a coach's lift: listed in that order, net −0.5 shown as −1", () => {
  const list = playerAdjustments({ penalty: 5, chemistry: 2, extra: [{ label: COACH, amount: 2.5 }] });
  assert.deepEqual(list, [
    { label: OUT_OF_POSITION, amount: -5 },
    { label: CHEMISTRY, amount: 2 },
    { label: COACH, amount: 2.5 },
  ]);
  assert.equal(netAdjustment(list), -1);
  assert.equal(signed(netAdjustment(list)), "−1");
});

test("a bonus is written with a plus, a penalty with a minus sign, each to the nearest whole point", () => {
  assert.equal(signed(3), "+3");
  assert.equal(signed(-2), "−2");
  assert.equal(signed(1.6), "+2");
  assert.equal(signed(7.6), "+8");
  assert.equal(signed(-4.6), "−5");
});

test("a half rounds away from zero, anything less toward it", () => {
  assert.deepEqual([wholePoints(1.5), wholePoints(-1.5), wholePoints(2.4), wholePoints(-2.4)], [2, -2, 2, -2]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("in position with no teammates: nothing listed, net 0", () => {
  const list = playerAdjustments({ penalty: 0, chemistry: 0 });
  assert.deepEqual(list, []);
  assert.equal(netAdjustment(list), 0);
  assert.equal(signed(0), "0");
});

test("an adjustment under half a point is shown as 0", () => {
  assert.equal(signed(0.4), "0");
  assert.equal(signed(-0.4), "0");
  assert.equal(netAdjustment(playerAdjustments({ chemistry: 0.3 })), 0);
});

test("a penalty and a bonus that cancel are both listed, net 0", () => {
  const list = playerAdjustments({ penalty: 2, chemistry: 2 });
  assert.equal(list.length, 2);
  assert.equal(netAdjustment(list), 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("missing numbers count as none, and a floating-point sum just under a half still rounds as the half it is", () => {
  assert.deepEqual(playerAdjustments({}), []);
  const list = playerAdjustments({
    extra: [
      { label: "a", amount: 0.1 },
      { label: "b", amount: 0.1 },
      { label: "c", amount: -0.7 },
    ],
  });
  // 0.1 + 0.1 − 0.7 adds up to −0.49999999999999994 in floating point: really −0.5, so −1.
  assert.equal(netAdjustment(list), -1);
});
