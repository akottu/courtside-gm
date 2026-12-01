import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildAnalyticsReport,
  dayRange,
  easternDayHour,
  type ActivityRow,
  type EventRow,
} from "@/domain/site/analyticsReport";

const ev = (
  at: string,
  vid: string,
  event: string,
  props: Record<string, unknown> = {},
  device = "phone",
): EventRow => ({
  at,
  vid,
  event,
  props,
  device,
});

test("Eastern day and hour, across midnight UTC", () => {
  assert.deepEqual(easternDayHour("2026-12-01T03:30:00Z"), { day: "2026-11-30", hour: 22 });
  assert.deepEqual(easternDayHour("2026-12-01T05:10:00Z"), { day: "2026-12-01", hour: 0 });
  assert.deepEqual(dayRange("2026-12-01", 3), ["2026-11-29", "2026-11-30", "2026-12-01"]);
});

test("visitors, signed-in browsers, accounts and hours are counted once each", () => {
  const events: EventRow[] = [
    ev("2026-11-30T15:05:00Z", "a", "visit", { new_visitor: true, referrer: "reddit.com" }),
    ev("2026-11-30T15:06:00Z", "a", "draft_started", { place: "cpu", signed_in: true }),
    ev("2026-11-30T15:20:00Z", "a", "draft_finished", { place: "cpu", signed_in: true }),
    ev("2026-11-30T23:00:00Z", "b", "visit", { new_visitor: false }, "desktop"),
    ev("2026-11-30T23:01:00Z", "b", "came_back", { days: 2 }, "desktop"),
    ev("2026-11-30T23:02:00Z", "b", "draft_started", { place: "gauntlet" }, "desktop"),
    // The next Eastern day (04:59 UTC is still Nov 30 in Eastern; 05:01 is Dec 1).
    ev("2026-12-01T05:01:00Z", "c", "visit", { new_visitor: true }),
  ];
  const activity: ActivityRow[] = [
    { at: "2026-11-30T15:21:00Z", user: "u1", kind: "game" },
    { at: "2026-11-30T15:40:00Z", user: "u1", kind: "chat" },
    { at: "2026-11-30T16:00:00Z", user: "u2", kind: "signup" },
  ];
  const r = buildAnalyticsReport(
    events,
    activity,
    ["2026-11-30", "2026-12-01"],
    "2026-11-30",
    new Date("2026-12-01T06:00:00Z"),
  );
  const nov30 = r.days[0];
  assert.equal(nov30.visitors, 2);
  assert.equal(nov30.signedIn, 1);
  assert.equal(nov30.newVisitors, 1);
  assert.equal(nov30.returning, 1);
  assert.equal(nov30.players, 1); // u1 counted once; the sign-up alone isn't activity
  assert.equal(nov30.signups, 1);
  assert.equal(nov30.draftsStarted, 2);
  assert.equal(nov30.draftsFinished, 1);
  assert.equal(nov30.games, 1);
  assert.equal(nov30.phone, 0.5);
  assert.deepEqual(nov30.referrers, [{ host: "reddit.com", visits: 1 }]);
  assert.equal(r.days[1].visitors, 1);
  // 15:05 UTC is 10 AM Eastern; 23:00 UTC is 6 PM.
  assert.equal(r.hours[10].visitors, 1);
  assert.equal(r.hours[10].signedIn, 1);
  assert.equal(r.hours[10].games, 1);
  assert.equal(r.hours[18].visitors, 1);
  assert.equal(r.hours[11].signups, 1);
  assert.deepEqual(r.places, [
    { place: "cpu", drafts: 1 },
    { place: "gauntlet", drafts: 1 },
  ]);
});
