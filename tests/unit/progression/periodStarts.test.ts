// When today's, this week's and this month's missions began (dayStartUtc, weekStartUtc, monthStartUtc):
// midnight Eastern as a UTC instant. The server counts a period's games from these.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayStartUtc, monthStartUtc, weekStartUtc } from "@/domain/progression/missions";

const iso = (d: Date) => d.toISOString();
const at = (s: string) => new Date(s);

// ── dayStartUtc ──────────────────────────────────────────────────────

test("today starts at midnight Eastern: 05:00 UTC in winter, 04:00 UTC in summer", () => {
  assert.equal(iso(dayStartUtc(at("2026-12-01T17:00:00.123Z"))), "2026-12-01T05:00:00.000Z");
  assert.equal(iso(dayStartUtc(at("2026-07-01T17:00:00Z"))), "2026-07-01T04:00:00.000Z");
});

test("on the clock-change days, today starts at the offset in force at midnight", () => {
  // Spring forward at 2am: midnight was still EST.
  assert.equal(iso(dayStartUtc(at("2026-03-08T17:00:00Z"))), "2026-03-08T05:00:00.000Z");
  // Fall back at 2am: midnight was still EDT.
  assert.equal(iso(dayStartUtc(at("2026-11-01T17:00:00Z"))), "2026-11-01T04:00:00.000Z");
});

test("at 11:30pm Eastern, today is still the Eastern day that began 23.5 hours earlier", () => {
  assert.equal(iso(dayStartUtc(at("2026-12-02T04:30:00Z"))), "2026-12-01T05:00:00.000Z");
});

// ── weekStartUtc ─────────────────────────────────────────────────────

test("the week starts at Monday midnight Eastern: 05:00 UTC in winter, 04:00 UTC in summer", () => {
  assert.equal(iso(weekStartUtc(at("2026-12-02T17:00:00.123Z"))), "2026-11-30T05:00:00.000Z");
  assert.equal(iso(weekStartUtc(at("2026-07-15T17:00:00Z"))), "2026-07-13T04:00:00.000Z");
});

test("a week with a clock change inside it starts at the offset in force on its Monday", () => {
  // Sun Mar 8 (EDT from 2am): the week began Mon Mar 2, EST.
  assert.equal(iso(weekStartUtc(at("2026-03-08T17:00:00Z"))), "2026-03-02T05:00:00.000Z");
  // Sun Nov 1 (EST from 2am): the week began Mon Oct 26, EDT.
  assert.equal(iso(weekStartUtc(at("2026-11-01T17:00:00Z"))), "2026-10-26T04:00:00.000Z");
});

test("Sunday 11:30pm Eastern is still last Monday's week; Monday 12:30am starts a new one", () => {
  assert.equal(iso(weekStartUtc(at("2026-12-07T04:30:00Z"))), "2026-11-30T05:00:00.000Z");
  assert.equal(iso(weekStartUtc(at("2026-12-07T05:30:00Z"))), "2026-12-07T05:00:00.000Z");
});

test("a week that crosses the new year starts on its Monday in the old year", () => {
  assert.equal(iso(weekStartUtc(at("2027-01-01T17:00:00Z"))), "2026-12-28T05:00:00.000Z");
});

// ── monthStartUtc ────────────────────────────────────────────────────

test("the month starts at midnight Eastern on the 1st: 05:00 UTC in winter, 04:00 UTC in summer", () => {
  assert.equal(iso(monthStartUtc(at("2026-12-15T17:00:00Z"))), "2026-12-01T05:00:00.000Z");
  assert.equal(iso(monthStartUtc(at("2026-07-20T17:00:00Z"))), "2026-07-01T04:00:00.000Z");
});

test("a month with a clock change inside it starts at the offset in force on the 1st", () => {
  assert.equal(iso(monthStartUtc(at("2026-11-15T17:00:00Z"))), "2026-11-01T04:00:00.000Z");
  assert.equal(iso(monthStartUtc(at("2026-03-15T17:00:00Z"))), "2026-03-01T05:00:00.000Z");
});

test("11:30pm Dec 31 Eastern is still December; 12:30am Jan 1 is January", () => {
  assert.equal(iso(monthStartUtc(at("2027-01-01T04:30:00Z"))), "2026-12-01T05:00:00.000Z");
  assert.equal(iso(monthStartUtc(at("2027-01-01T05:30:00Z"))), "2027-01-01T05:00:00.000Z");
});

// ── Invalid input ────────────────────────────────────────────────────

test("an invalid date is refused with a RangeError rather than giving a made-up start", () => {
  const bad = new Date("not a date");
  for (const start of [dayStartUtc, weekStartUtc, monthStartUtc]) {
    assert.throws(() => start(bad), RangeError, start.name);
  }
});
