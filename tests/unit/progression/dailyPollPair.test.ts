/** pollFor: the daily poll's two modes for an Eastern day, the same for everyone. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { POLL_MODES, pollFor } from "@/domain/progression/dailyPoll";

/** Every day of 2027, as Eastern-day keys ("2027-01-01" …), built from UTC dates so the machine's zone doesn't matter. */
const DAYS = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));

test("every day's poll offers two different modes from the poll's list", () => {
  for (const day of DAYS) {
    const [a, b] = pollFor(day).options;
    assert.notEqual(a, b, day);
    assert.ok(POLL_MODES.includes(a) && POLL_MODES.includes(b), day);
  }
});

test("the same day always gets the same poll", () => {
  assert.deepEqual(pollFor("2026-12-01"), pollFor("2026-12-01"));
});

test("the pair changes from day to day", () => {
  const pairs = DAYS.slice(0, 28).map((d) => pollFor(d).options.join("|"));
  assert.ok(new Set(pairs).size > 20, `${new Set(pairs).size} different pairs in 28 days`);
});

test("Downhill never comes up before the day it was added to the poll (2026-11-27)", () => {
  const before = Array.from({ length: 26 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
  for (const day of before) assert.ok(!pollFor(day).options.includes("downhill"), day);
});

// Sad and invalid paths don't apply: every day has a poll, and the day key comes from pollDay() on the
// server, never from a request.
