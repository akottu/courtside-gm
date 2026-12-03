/**
 * monthName (src/domain/modes/franchise.ts): a Franchise month id's month,
 * "2026-11" → "November". Passes under any machine time zone.
 *
 * No sad path: a pure formatter of a month id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { monthName } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("each month id gives its English month name", () => {
  assert.equal(monthName("2026-11"), "November");
  assert.equal(monthName("2027-01"), "January");
  assert.equal(monthName("2026-12"), "December");
});

// ── Invalid input ────────────────────────────────────────────────────

test("a month written without its leading zero is read the same", () => {
  assert.equal(monthName("2026-3"), "March");
});
