// When a Franchise month ends (monthEnd and franchiseMonth,
// src/domain/modes/franchise.ts): midnight Eastern, across clock changes and years.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchiseMonth, monthEnd } from "@/domain/modes/franchise";

test("a winter month ends at midnight Eastern standard time (05:00 UTC)", () => {
  assert.equal(monthEnd("2026-11").toISOString(), "2026-12-01T05:00:00.000Z");
});

test("a summer month ends at midnight Eastern daylight time (04:00 UTC)", () => {
  assert.equal(monthEnd("2026-07").toISOString(), "2026-08-01T04:00:00.000Z");
});

test("December ends at midnight Eastern on January 1st of the next year", () => {
  assert.equal(monthEnd("2026-12").toISOString(), "2027-01-01T05:00:00.000Z");
});

test("the month of a moment is read in Eastern time, not UTC", () => {
  assert.equal(franchiseMonth(new Date("2026-12-01T04:59:59Z")), "2026-11");
  assert.equal(franchiseMonth(new Date("2026-12-01T05:00:00Z")), "2026-12");
});
