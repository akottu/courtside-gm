// The bot tick's clock: the Eastern day of a moment, minutes past its
// midnight and when that midnight was (easternClock, src/domain/pvp/botSchedule.ts).
// The bot tick counts the day's games from `midnight`. The answer must not
// depend on the machine's time zone: run under TZ=UTC, America/Los_Angeles, Asia/Kolkata.
import assert from "node:assert/strict";
import { test } from "node:test";
import { easternClock } from "@/domain/pvp/botSchedule";

const at = (iso: string) => easternClock(Date.parse(iso));
const iso = (ms: number) => new Date(ms).toISOString();

// ── Happy ───────────────────────────────────────────────────────────

test("in winter (EST) 22:40:30 UTC is 5:40:30pm Eastern, with midnight at 05:00 UTC", () => {
  const c = at("2026-12-01T22:40:30Z");
  assert.equal(c.day, "2026-12-01");
  assert.equal(c.minutes, 17 * 60 + 40.5);
  assert.equal(iso(c.midnight), "2026-12-01T05:00:00.000Z");
});

test("a moment with a fractional second still gives midnight on the exact second", () => {
  const c = at("2026-12-01T22:40:30.750Z");
  assert.equal(c.day, "2026-12-01");
  assert.equal(c.minutes, 17 * 60 + 40.5);
  assert.equal(iso(c.midnight), "2026-12-01T05:00:00.000Z");
});

test("in summer (EDT) 16:00 UTC is noon Eastern, with midnight at 04:00 UTC", () => {
  const c = at("2026-07-04T16:00:00Z");
  assert.equal(c.day, "2026-07-04");
  assert.equal(c.minutes, 12 * 60);
  assert.equal(iso(c.midnight), "2026-07-04T04:00:00.000Z");
});

// ── Sad (day boundaries) ────────────────────────────────────────────

test("a minute before Eastern midnight is still the previous Eastern day, though UTC has moved on", () => {
  const c = at("2026-12-02T04:59:00Z");
  assert.equal(c.day, "2026-12-01");
  assert.equal(c.minutes, 23 * 60 + 59);
});

test("a minute after Eastern midnight is the new Eastern day, one minute in", () => {
  const c = at("2026-12-02T05:01:00Z");
  assert.equal(c.day, "2026-12-02");
  assert.equal(c.minutes, 1);
  assert.equal(iso(c.midnight), "2026-12-02T05:00:00.000Z");
});

test(
  "on the days the clocks change, midnight is when that Eastern day really began",
  { todo: "violations.md: Bot schedule midnight an hour off on clock-change days" },
  () => {
    // 2026-03-08: clocks go forward at 2am; the day began at 00:00 EST = 05:00 UTC.
    assert.equal(iso(at("2026-03-08T16:00:00Z").midnight), "2026-03-08T05:00:00.000Z");
    // 2026-11-01: clocks go back at 2am; the day began at 00:00 EDT = 04:00 UTC.
    assert.equal(iso(at("2026-11-01T16:00:00Z").midnight), "2026-11-01T04:00:00.000Z");
  },
);

// Invalid input: not applicable. The bot tick passes Date.now(), a number of
// milliseconds; there is no outside input.
