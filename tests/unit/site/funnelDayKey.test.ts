/**
 * Action: which Eastern day an event lands on in the funnel report (dayKey,
 * the day rows of /admin/funnel): the US Eastern date of an ISO instant, like
 * "2026-12-01", following daylight saving, whatever the machine's time zone.
 *
 * Sad path: none, every instant has an Eastern day.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayKey } from "@/domain/site/funnelReport";

// ── Happy path ────────────────────────────────────────────────────────────────

test("an event in the afternoon lands on that Eastern date", () => {
  assert.equal(dayKey("2026-12-01T18:00:00Z"), "2026-12-01");
});

test("in winter an event at 03:30 UTC lands on the previous Eastern day, and 05:00 UTC on the new one", () => {
  assert.equal(dayKey("2026-12-02T03:30:00Z"), "2026-12-01");
  assert.equal(dayKey("2026-12-02T04:59:59Z"), "2026-12-01");
  assert.equal(dayKey("2026-12-02T05:00:00Z"), "2026-12-02");
});

test("in summer the Eastern day starts at 04:00 UTC", () => {
  assert.equal(dayKey("2027-07-15T03:59:59Z"), "2027-07-14");
  assert.equal(dayKey("2027-07-15T04:00:00Z"), "2027-07-15");
});

test("a time written with an offset lands on its Eastern day", () => {
  assert.equal(dayKey("2026-12-01T23:30:00-05:00"), "2026-12-01");
  assert.equal(dayKey("2026-12-02T09:00:00+05:30"), "2026-12-01");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a time that isn't a date lands on no day, so it can't be counted in one", () => {
  for (const at of ["not a date", ""]) assert.doesNotMatch(dayKey(at), /^\d{4}-\d{2}-\d{2}$/, JSON.stringify(at));
});
