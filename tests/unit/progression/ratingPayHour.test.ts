/**
 * Action: the hour being paid, in UTC, like "2026-12-01T06" (payHour: part of
 * every rating payment's ledger ref, so one payment per mode, person and hour).
 *
 * Sad path: none, date formatting with no refusal.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { payHour } from "@/domain/progression/ratingPay";

// ── Happy path ────────────────────────────────────────────────────────────────

test("the paid hour is the UTC date and hour", () => {
  assert.equal(payHour(new Date("2026-12-01T06:42:10Z")), "2026-12-01T06");
});

test("any instant in an hour gives the same hour; the next hour starts a new one", () => {
  assert.equal(payHour(new Date("2026-12-01T06:00:00.000Z")), payHour(new Date("2026-12-01T06:59:59.999Z")));
  assert.equal(payHour(new Date("2026-12-01T07:00:00.000Z")), "2026-12-01T07");
});

test("the hour is UTC, whatever the time in Eastern (11 PM Eastern on Nov 30 is Dec 1, 04:00 UTC)", () => {
  assert.equal(payHour(new Date("2026-11-30T23:00:00-05:00")), "2026-12-01T04");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an invalid time is refused with a RangeError rather than paying a made-up hour", () => {
  assert.throws(() => payHour(new Date("nope")), RangeError);
});
