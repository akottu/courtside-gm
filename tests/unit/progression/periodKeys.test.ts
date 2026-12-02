// Which day, week and month it is for missions (currentDay, currentWeek, currentMonth): Eastern time.
// These read the clock, so each test freezes it (violations.md: "Clock reads inside domain code").
import { test } from "node:test";
import assert from "node:assert/strict";
import { currentDay, currentMonth, currentWeek } from "@/domain/progression/missions";
import { atClock } from "../../helpers/progression";

// ── currentDay ───────────────────────────────────────────────────────

test("currentDay at 11:30pm Eastern is still that Eastern day, though UTC is a day ahead", () => {
  assert.equal(
    atClock("2026-11-29T04:30:00Z", () => currentDay()),
    "2026-11-28",
  );
});

test("currentDay at 12:30am Eastern is the new Eastern day", () => {
  assert.equal(
    atClock("2026-11-29T05:30:00Z", () => currentDay()),
    "2026-11-29",
  );
});

test("currentDay turns over at 05:00 UTC before the March clock change and 04:00 UTC after it", () => {
  assert.equal(
    atClock("2026-03-08T04:30:00Z", () => currentDay()),
    "2026-03-07",
  );
  assert.equal(
    atClock("2026-03-08T05:30:00Z", () => currentDay()),
    "2026-03-08",
  );
  assert.equal(
    atClock("2026-03-09T03:30:00Z", () => currentDay()),
    "2026-03-08",
  );
  assert.equal(
    atClock("2026-03-09T04:30:00Z", () => currentDay()),
    "2026-03-09",
  );
});

test("currentDay turns over at 04:00 UTC before the November clock change and 05:00 UTC after it", () => {
  assert.equal(
    atClock("2026-11-01T03:30:00Z", () => currentDay()),
    "2026-10-31",
  );
  assert.equal(
    atClock("2026-11-01T04:30:00Z", () => currentDay()),
    "2026-11-01",
  );
  assert.equal(
    atClock("2026-11-02T04:30:00Z", () => currentDay()),
    "2026-11-01",
  );
  assert.equal(
    atClock("2026-11-02T05:30:00Z", () => currentDay()),
    "2026-11-02",
  );
});

// ── currentWeek ──────────────────────────────────────────────────────

test("currentWeek is keyed by the Eastern Monday the week began on", () => {
  // Sat Nov 28, 11:30pm Eastern.
  assert.equal(
    atClock("2026-11-29T04:30:00Z", () => currentWeek()),
    "2026-W11-23",
  );
});

test("currentWeek on Sunday 11:30pm Eastern is still the old week; Monday 12:30am is the new one", () => {
  assert.equal(
    atClock("2026-11-30T04:30:00Z", () => currentWeek()),
    "2026-W11-23",
  );
  assert.equal(
    atClock("2026-11-30T05:30:00Z", () => currentWeek()),
    "2026-W11-30",
  );
});

test("currentWeek in the first days of a year uses the year of the Monday the week began on", () => {
  // Fri Jan 1 2027: the week began Mon Dec 28 2026.
  assert.equal(
    atClock("2027-01-01T17:00:00Z", () => currentWeek()),
    "2026-W12-28",
  );
  // Sun Jan 3, 11:30pm Eastern; then Mon Jan 4, 12:30am.
  assert.equal(
    atClock("2027-01-04T04:30:00Z", () => currentWeek()),
    "2026-W12-28",
  );
  assert.equal(
    atClock("2027-01-04T05:30:00Z", () => currentWeek()),
    "2027-W01-04",
  );
});

test("currentWeek on the Sundays the clocks change is still the week that began on Monday", () => {
  assert.equal(
    atClock("2026-03-08T17:00:00Z", () => currentWeek()),
    "2026-W03-02",
  );
  assert.equal(
    atClock("2026-11-01T17:00:00Z", () => currentWeek()),
    "2026-W10-26",
  );
});

// ── currentMonth ─────────────────────────────────────────────────────

test("currentMonth turns over at midnight Eastern on the 1st, not midnight UTC", () => {
  assert.equal(
    atClock("2026-12-01T04:30:00Z", () => currentMonth()),
    "2026-11",
  );
  assert.equal(
    atClock("2026-12-01T05:30:00Z", () => currentMonth()),
    "2026-12",
  );
});

test("currentMonth at the new year: 11:59pm Dec 31 Eastern is December, midnight is January", () => {
  assert.equal(
    atClock("2027-01-01T04:59:00Z", () => currentMonth()),
    "2026-12",
  );
  assert.equal(
    atClock("2027-01-01T05:00:00Z", () => currentMonth()),
    "2027-01",
  );
});

// Invalid input doesn't apply: these take no arguments (they read the clock).
