/**
 * monthLabel (src/domain/modes/franchise.ts): a Franchise month id as a
 * heading, "2026-11" → "November 2026". Passes under any machine time zone.
 *
 * No sad path: a pure formatter of a month id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { monthLabel } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("a month id reads as the month and year", () => {
  assert.equal(monthLabel("2026-11"), "November 2026");
  assert.equal(monthLabel("2027-01"), "January 2027");
});

// ── Invalid input ────────────────────────────────────────────────────

test("a month written without its leading zero is read the same", () => {
  assert.equal(monthLabel("2026-3"), "March 2026");
});
