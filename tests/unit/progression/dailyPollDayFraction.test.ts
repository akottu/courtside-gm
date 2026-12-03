/**
 * Action: how far through its Eastern day an instant is (dayFraction, the
 * default for shownCounts: it decides how many bots have voted so far).
 * 0 at midnight Eastern, 0.5 at noon, just under 1 at 11:59:59 PM.
 *
 * Sad path: none, every instant has a fraction of its Eastern day. Invalid
 * input: none, it's called only with the clock (shownCounts' default).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayFraction } from "@/domain/progression/dailyPoll";
import { atClock } from "../../helpers/progression";

const at = (iso: string) => dayFraction(new Date(iso));

test("midnight Eastern is the start of the day (0), in winter and in summer", () => {
  assert.equal(at("2026-12-02T05:00:00Z"), 0);
  assert.equal(at("2027-07-15T04:00:00Z"), 0);
});

test("noon Eastern is halfway (0.5), in winter and in summer", () => {
  assert.equal(at("2026-12-02T17:00:00Z"), 0.5);
  assert.equal(at("2027-07-15T16:00:00Z"), 0.5);
});

test("7 AM Eastern (when the bots start voting) is 7/24 of the way", () => {
  assert.equal(at("2026-12-02T12:00:00Z"), 7 / 24);
});

test("one second before midnight Eastern is just under the end (1)", () => {
  assert.equal(at("2026-12-03T04:59:59Z"), 86_399 / 86_400);
});

test("the fraction counts seconds, not just hours", () => {
  assert.equal(at("2026-12-02T17:00:30Z"), (12 * 3600 + 30) / 86_400);
});

test("with no argument it's how far through today the clock is", () => {
  assert.equal(
    atClock("2026-12-02T23:00:00Z", () => dayFraction()),
    0.75,
  );
});
