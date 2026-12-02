/**
 * daysInMonth (src/domain/modes/franchise.ts): how many days a Franchise
 * month ("YYYY-MM") has, leap years included. Passes under any machine time zone.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { daysInMonth } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("31-day and 30-day months", () => {
  assert.equal(daysInMonth("2026-12"), 31);
  assert.equal(daysInMonth("2026-01"), 31);
  assert.equal(daysInMonth("2026-11"), 30);
  assert.equal(daysInMonth("2026-04"), 30);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("February has 28 days, 29 in a leap year, and 28 in a century year that isn't one", () => {
  assert.equal(daysInMonth("2026-02"), 28);
  assert.equal(daysInMonth("2028-02"), 29);
  assert.equal(daysInMonth("2000-02"), 29);
  assert.equal(daysInMonth("2100-02"), 28);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a month written without its leading zero is read the same", () => {
  assert.equal(daysInMonth("2026-2"), 28);
  assert.equal(daysInMonth("2026-9"), 30);
});
