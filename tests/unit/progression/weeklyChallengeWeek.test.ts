// Which weekly challenge is running (currentChallenge, previousChallenge): Sunday 12:00 AM Eastern to the
// next, from Nov 8 2026; the week before that (2026-W45) ran on the old Monday UTC-5 rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { currentChallenge, previousChallenge } from "@/domain/progression/weeklyChallenge";

const at = (iso: string) => currentChallenge(new Date(iso));

// ── Happy ────────────────────────────────────────────────────────────

test("2026-W45 keeps its old start (Mon Nov 2, 00:00 UTC-5) and runs until Sun Nov 8, 12:00 AM EST", () => {
  const w = at("2026-11-05T22:00:00Z");
  assert.equal(w.week, "2026-W45");
  assert.equal(w.startsAt.toISOString(), "2026-11-02T05:00:00.000Z");
  assert.equal(w.endsAt.toISOString(), "2026-11-08T05:00:00.000Z");
});

test("from Sun Nov 8, 12:00 AM EST the challenge is 2026-W46, running a week to the next Sunday midnight", () => {
  const w46 = at("2026-11-08T05:00:00Z");
  assert.equal(w46.week, "2026-W46");
  assert.equal(w46.startsAt.toISOString(), "2026-11-08T05:00:00.000Z");
  assert.equal(w46.endsAt.toISOString(), "2026-11-15T05:00:00.000Z");
});

test("the next week's challenge is a different game type", () => {
  assert.notEqual(at("2026-11-08T05:00:00Z").category, at("2026-11-05T22:00:00Z").category);
});

test("in summer a challenge week runs Sunday 04:00 UTC to Sunday 04:00 UTC (midnight EDT)", () => {
  const summer = at("2027-07-14T12:00:00Z");
  assert.equal(summer.startsAt.toISOString(), "2027-07-11T04:00:00.000Z");
  assert.equal(summer.endsAt.toISOString(), "2027-07-18T04:00:00.000Z");
});

test("the week the clocks spring forward starts at midnight EST and ends at midnight EDT", () => {
  // Clocks change at 2 AM on Sun Mar 14, 2027, so that midnight is still EST.
  const spring = at("2027-03-17T12:00:00Z");
  assert.equal(spring.startsAt.toISOString(), "2027-03-14T05:00:00.000Z");
  assert.equal(spring.endsAt.toISOString(), "2027-03-21T04:00:00.000Z");
});

test("for two years, each week starts when the last ended, with an id never used before", () => {
  const seen = new Set<string>();
  let prev = at("2026-11-02T06:00:00Z");
  seen.add(prev.week);
  for (let i = 0; i < 104; i++) {
    const next = currentChallenge(new Date(prev.endsAt.getTime()));
    assert.equal(next.startsAt.getTime(), prev.endsAt.getTime(), `gap after ${prev.week}`);
    assert.ok(!seen.has(next.week), `repeated id ${next.week}`);
    seen.add(next.week);
    prev = next;
  }
});

test("previousChallenge an hour into a week is the week that just ended", () => {
  let week = at("2026-11-02T06:00:00Z");
  for (let i = 0; i < 104; i++) {
    const next = currentChallenge(new Date(week.endsAt.getTime()));
    assert.equal(previousChallenge(new Date(next.startsAt.getTime() + 3_600_000)).week, week.week, next.week);
    week = next;
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("one second before Sun Nov 8, 12:00 AM EST is still 2026-W45", () => {
  assert.equal(at("2026-11-08T04:59:59Z").week, "2026-W45");
});

test("Saturday 11:59 PM Eastern is still the old week", () => {
  assert.equal(at("2026-11-15T04:59:00Z").week, "2026-W46");
});

// ── Invalid input ────────────────────────────────────────────────────

test("an invalid date is refused with a RangeError rather than giving a made-up week", () => {
  assert.throws(() => currentChallenge(new Date("nope")), RangeError);
});

test("previousChallenge of an invalid date is refused with a RangeError rather than giving a made-up week", () => {
  assert.throws(() => previousChallenge(new Date("nope")), RangeError);
});
