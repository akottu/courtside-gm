/**
 * Action: which day's poll is running (pollDay: the key for every poll vote in
 * /api/poll, botTick, DailyPoll and OnlineNowCard). Polls change at midnight
 * Eastern, following daylight saving, whatever the machine's time zone.
 *
 * Sad path: none, every instant has an Eastern day. Invalid input: none, it's
 * called only with the clock (no argument, or botTick's own `now`).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pollDay } from "@/domain/progression/dailyPoll";
import { currentDay } from "@/domain/progression/missions";
import { atClock } from "../../helpers/progression";

const day = (iso: string) => pollDay(new Date(iso));

test("the poll day is the Eastern date, written like 2026-11-26", () => {
  assert.equal(day("2026-11-26T17:00:00Z"), "2026-11-26");
});

test("in winter (EST) the poll changes at 05:00 UTC", () => {
  assert.equal(day("2026-12-02T04:59:59Z"), "2026-12-01");
  assert.equal(day("2026-12-02T05:00:00Z"), "2026-12-02");
});

test("in summer (EDT) the poll changes at 04:00 UTC", () => {
  assert.equal(day("2027-07-15T03:59:59Z"), "2027-07-14");
  assert.equal(day("2027-07-15T04:00:00Z"), "2027-07-15");
});

test("the poll keeps its day across New Year's Eve until midnight Eastern", () => {
  assert.equal(day("2027-01-01T04:30:00Z"), "2026-12-31");
});

test("with no argument it's today's Eastern day, the same day the missions use", () => {
  for (const iso of ["2026-12-02T04:59:59Z", "2026-12-02T05:00:00Z", "2027-07-15T03:30:00Z"]) {
    const [poll, missions] = atClock(iso, () => [pollDay(), currentDay()]);
    assert.equal(poll, missions, iso);
  }
});
