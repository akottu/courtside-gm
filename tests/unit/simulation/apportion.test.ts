/** apportion: splits a whole-number total into whole shares by weight, adding up exactly. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { apportion } from "@/domain/simulation/boxScore";
import { sum } from "../../helpers/draft";

test("an even split that doesn't divide gives the leftover to the earliest share", () => {
  assert.deepEqual(apportion(10, [1, 1, 1]), [4, 3, 3]);
});

test("uneven weights give whole shares that add up exactly to the total", () => {
  const shares = apportion(101, [0.3, 2.7, 1.1, 0.9, 5]);
  assert.equal(sum(shares), 101);
  assert.ok(shares.every((s) => Number.isInteger(s) && s >= 0));
  assert.ok(shares[4] > shares[1] && shares[1] > shares[0], "bigger weight, bigger share");
});

test("the share with the biggest remainder gets the leftover point", () => {
  // 7 × [0.6, 0.4] = [4.2, 2.8]: floors 4 and 2, and the second share's 0.8 remainder takes the last point.
  assert.deepEqual(apportion(7, [0.6, 0.4]), [4, 3]);
});

test("a total of zero gives every share zero", () => {
  assert.deepEqual(apportion(0, [1, 2]), [0, 0]);
});

test("weights that are all zero give every share zero instead of dividing by zero", () => {
  assert.deepEqual(apportion(7, [0, 0]), [0, 0]);
});

test("a negative total gives every share zero", () => {
  assert.deepEqual(apportion(-5, [1, 1]), [0, 0]);
});

test("no weights give no shares", () => {
  assert.deepEqual(apportion(10, []), []);
});
