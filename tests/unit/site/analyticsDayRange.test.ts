/**
 * Action: choosing the days the analytics report covers (dayRange): the `count`
 * Eastern days ending with `last`. /api/admin/analytics also uses it to check
 * the day an admin picks is in range.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayRange } from "@/domain/site/analyticsReport";

// ── Happy path ────────────────────────────────────────────────────────────────

test("three days ending on Dec 1 run oldest first", () => {
  assert.deepEqual(dayRange("2026-12-01", 3), ["2026-11-29", "2026-11-30", "2026-12-01"]);
});

test("a range crossing a year and a leap day keeps every calendar day", () => {
  assert.deepEqual(dayRange("2025-01-01", 2), ["2024-12-31", "2025-01-01"]);
  assert.deepEqual(dayRange("2024-03-01", 3), ["2024-02-28", "2024-02-29", "2024-03-01"]);
});

test("one day is just that day", () => {
  assert.deepEqual(dayRange("2026-12-01", 1), ["2026-12-01"]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a count of zero or less gives no days", () => {
  assert.deepEqual(dayRange("2026-12-01", 0), []);
  assert.deepEqual(dayRange("2026-12-01", -3), []);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a day that isn't YYYY-MM-DD is refused with a RangeError", () => {
  assert.throws(() => dayRange("yesterday", 2), RangeError);
});
