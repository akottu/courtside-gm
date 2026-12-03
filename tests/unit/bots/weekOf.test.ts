// The Monday-based week id of an Eastern day (weekOf, src/domain/pvp/botBackpay.ts):
// the key the bots' back pay files weekly missions under, which must be the
// week the live missions use (currentWeek in src/domain/progression/missions.ts).
// Pure date arithmetic in UTC; run under TZ=UTC, America/Los_Angeles, Asia/Kolkata.
// Sad path: n/a, every day has a week. Invalid input: n/a, the days come from
// easternDayHour over stored played_at times, always YYYY-MM-DD.
import assert from "node:assert/strict";
import { test } from "node:test";
import { weekOf } from "@/domain/pvp/botBackpay";
import { currentWeek } from "@/domain/progression/missions";
import { atClock, dayKeys } from "../../helpers/progression";

// ── Happy ────────────────────────────────────────────────────────────

test("a Wednesday, the Monday before it and the Sunday after are all in that Monday's week", () => {
  assert.equal(weekOf("2026-12-02"), "2026-W11-30");
  assert.equal(weekOf("2026-11-30"), "2026-W11-30");
  assert.equal(weekOf("2026-12-06"), "2026-W11-30");
});

test("a Sunday belongs to the week that started six days before, not the one starting the next day", () => {
  assert.equal(weekOf("2026-11-29"), "2026-W11-23");
});

test("a New Year's Day on a Friday is in the week of the Monday in the old year", () => {
  assert.equal(weekOf("2027-01-01"), "2026-W12-28");
});

test("every day for five weeks gets the week id the live missions use at noon Eastern that day", () => {
  for (const day of dayKeys("2026-12-20", 35)) {
    const live = atClock(`${day}T17:00:00Z`, () => currentWeek());
    assert.equal(weekOf(day), live, day);
  }
});
