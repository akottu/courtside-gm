// A Franchise GM's money (franchiseMoney, src/domain/modes/franchise.ts):
// $50 to start, $10 for each later day shown, $5 per day already gone when joining.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchiseMoney } from "@/domain/modes/franchise";

test("joining on the 1st and showing up once gives $50", () => {
  assert.equal(franchiseMoney(0, 1, 0), 50);
});

test("each day shown after the first adds $10: thirty days is $340", () => {
  assert.equal(franchiseMoney(0, 30, 0), 340);
});

test("joining late adds $5 for each day of the month already gone", () => {
  assert.equal(franchiseMoney(19, 1, 0), 145);
});

test("money spent comes off what the GM has", () => {
  assert.equal(franchiseMoney(0, 3, 30), 40);
});

test("a GM with no days shown yet still has the starting $50 (no negative days)", () => {
  assert.equal(franchiseMoney(0, 0, 0), 50);
});

test("spending more than the GM had leaves negative money, not $0", () => {
  assert.equal(franchiseMoney(0, 1, 60), -10);
});
