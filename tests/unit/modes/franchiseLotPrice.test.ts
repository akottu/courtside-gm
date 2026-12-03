// A Franchise lot's price over time (lotPrice and lotExpired,
// src/domain/modes/franchise.ts): it falls every hour to $0 after seven days,
// and an unclaimed free player is dropped a day later.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FREE_AT_HOURS, lotExpired, lotPrice } from "@/domain/modes/franchise";

const H = 3600_000;
const T0 = Date.parse("2026-11-01T12:00:00Z");

test("a lot costs its opening price for its first hour", () => {
  for (const start of [3, 12, 28, 40]) {
    assert.equal(lotPrice(start, T0, T0), start);
    assert.equal(lotPrice(start, T0, T0 + H - 1), start);
  }
});

test("the price never rises, and stays at least $1 until the seventh day ends, whatever it opened at", () => {
  for (const start of [3, 12, 28, 40]) {
    let prev = start;
    for (let h = 1; h < FREE_AT_HOURS; h++) {
      const p = lotPrice(start, T0, T0 + h * H);
      assert.ok(p <= prev && p >= 1, `lot opened at ${start}, hour ${h}: ${p}`);
      prev = p;
    }
  }
});

test("the price changes only on the hour: a $40 lot is still $40 four and a half hours in, and $39 at five", () => {
  assert.equal(lotPrice(40, T0, T0 + 4.5 * H), 40);
  assert.equal(lotPrice(40, T0, T0 + 5 * H), 39);
});

test("a $40 lot has fallen to half price after three and a half days", () => {
  assert.equal(lotPrice(40, T0, T0 + (FREE_AT_HOURS / 2) * H), 20);
});

test("after seven days the lot is free", () => {
  for (const start of [3, 40]) {
    assert.equal(lotPrice(start, T0, T0 + FREE_AT_HOURS * H), 0);
    assert.equal(lotPrice(start, T0, T0 + 1000 * H), 0);
  }
});

test("the listing time may be an ISO string", () => {
  assert.equal(lotPrice(40, new Date(T0).toISOString(), T0 + (FREE_AT_HOURS / 2) * H), 20);
});

test("a listing time in the future reads as just opened", () => {
  assert.equal(lotPrice(12, T0 + 5 * H, T0), 12);
});

test("an unclaimed free player is dropped once a full day has passed after it went free, not before", () => {
  assert.equal(lotExpired(T0, T0 + (FREE_AT_HOURS + 24) * H - 1), false);
  assert.equal(lotExpired(T0, T0 + (FREE_AT_HOURS + 24) * H), true);
  assert.equal(lotExpired(new Date(T0).toISOString(), T0 + (FREE_AT_HOURS + 24) * H), true);
});
