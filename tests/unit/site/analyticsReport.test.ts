/**
 * Action: an admin opens /admin/analytics, and buildAnalyticsReport counts the
 * browsers (funnel_events) and accounts (saved games, matches, groups, chat,
 * sign-ups; src/server/adminAnalytics.ts) per Eastern day, with hours for one day.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAnalyticsReport, type ActivityRow, type EventRow } from "@/domain/site/analyticsReport";
import { activityRow, eventRow } from "../../helpers/site";

const BUILT = new Date("2026-12-01T06:00:00Z");
const report = (events: EventRow[], activity: ActivityRow[], days = ["2026-11-30", "2026-12-01"], day = days[0]) =>
  buildAnalyticsReport(events, activity, days, day, BUILT);

// ── Happy path ────────────────────────────────────────────────────────────────

test("visitors, signed-in browsers, accounts and hours are counted once each", () => {
  const events: EventRow[] = [
    eventRow("2026-11-30T15:05:00Z", "a", "visit", { new_visitor: true, referrer: "reddit.com" }),
    eventRow("2026-11-30T15:06:00Z", "a", "draft_started", { place: "cpu", signed_in: true }),
    eventRow("2026-11-30T15:20:00Z", "a", "draft_finished", { place: "cpu", signed_in: true }),
    eventRow("2026-11-30T23:00:00Z", "b", "visit", { new_visitor: false }, "desktop"),
    eventRow("2026-11-30T23:01:00Z", "b", "came_back", { days: 2 }, "desktop"),
    eventRow("2026-11-30T23:02:00Z", "b", "draft_started", { place: "gauntlet" }, "desktop"),
    // The next Eastern day (04:59 UTC is still Nov 30 in Eastern; 05:01 is Dec 1).
    eventRow("2026-12-01T05:01:00Z", "c", "visit", { new_visitor: true }),
  ];
  const activity = [
    activityRow("2026-11-30T15:21:00Z", "u1", "game"),
    activityRow("2026-11-30T15:40:00Z", "u1", "chat"),
    activityRow("2026-11-30T16:00:00Z", "u2", "signup"),
  ];
  const r = report(events, activity);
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

test("AI GM activity is counted apart from people's, by day and by hour", () => {
  const activity = [
    activityRow("2026-11-30T15:21:00Z", "u1", "game"),
    activityRow("2026-11-30T16:00:00Z", "b01-a", "game", true),
    activityRow("2026-11-30T16:05:00Z", "b01-a", "game", true),
    activityRow("2026-11-30T16:10:00Z", "b01-b", "online", true),
  ];
  const r = report([], activity, ["2026-11-30"]);
  const d = r.days[0];
  assert.deepEqual([d.players, d.games, d.online], [1, 1, 0]);
  assert.deepEqual(d.aiGms, { players: 2, games: 2, online: 1, groups: 0, chats: 0 });
  assert.equal(r.hours[11].aiGames, 2); // 16:00 UTC is 11 AM Eastern
  assert.equal(r.hours[11].aiPlayers, 2);
  assert.equal(r.hours[11].games, 0);
  assert.equal(r.hours[10].games, 1);
});

test("the report's days come back oldest first, as asked, with the build time", () => {
  const r = report([], [], ["2026-11-28", "2026-11-29", "2026-11-30"], "2026-11-30");
  assert.deepEqual(
    r.days.map((d) => d.day),
    ["2026-11-28", "2026-11-29", "2026-11-30"],
  );
  assert.equal(r.day, "2026-11-30");
  assert.equal(r.builtAt, "2026-12-01T06:00:00.000Z");
});

// ── Sad path: valid rows that don't count ─────────────────────────────────────

test("events and activity on days outside the range are left out", () => {
  const r = report(
    [eventRow("2026-11-29T15:00:00Z", "a", "visit", { new_visitor: true })],
    [activityRow("2026-12-02T15:00:00Z", "u1", "game")],
  );
  assert.deepEqual(
    r.days.map((d) => [d.visitors, d.games]),
    [
      [0, 0],
      [0, 0],
    ],
  );
  assert.ok(r.hours.every((h) => h.visitors === 0 && h.games === 0));
});

test("the hour-by-hour view only counts the chosen day", () => {
  const r = report(
    [eventRow("2026-12-01T15:00:00Z", "a", "draft_started", { place: "cpu" })],
    [activityRow("2026-12-01T15:00:00Z", "u1", "game")],
    ["2026-11-30", "2026-12-01"],
    "2026-11-30",
  );
  assert.equal(r.days[1].draftsStarted, 1);
  assert.ok(r.hours.every((h) => h.visitors === 0 && h.draftsStarted === 0 && h.games === 0));
  assert.deepEqual(r.places, []);
});

test("an AI GM's sign-up is not counted anywhere", () => {
  const r = report([], [activityRow("2026-11-30T15:00:00Z", "b01-a", "signup", true)], ["2026-11-30"]);
  assert.equal(r.days[0].signups, 0);
  assert.equal(r.days[0].aiGms.players, 0);
  assert.equal(r.hours[10].signups, 0);
  assert.equal(r.hours[10].aiPlayers, 0);
});

test("a visitor coming back a second time the same day counts as one returning visitor", () => {
  const r = report(
    [eventRow("2026-11-30T15:00:00Z", "b", "came_back"), eventRow("2026-11-30T20:00:00Z", "b", "came_back")],
    [],
    ["2026-11-30"],
  );
  assert.equal(r.days[0].returning, 1);
  assert.equal(r.days[0].visitors, 1);
});

// ── Invalid input: empty, unknown or malformed rows ───────────────────────────

test("no events and no activity gives zero for every day and hour, and no phone share", () => {
  const r = report([], [], ["2026-11-30"]);
  const d = r.days[0];
  assert.deepEqual(
    [d.visitors, d.signedIn, d.newVisitors, d.players, d.signups, d.draftsStarted, d.games, d.shares],
    [0, 0, 0, 0, 0, 0, 0, 0],
  );
  assert.equal(d.phone, null);
  assert.deepEqual(d.referrers, []);
  assert.equal(r.hours.length, 24);
  assert.ok(r.hours.every((h, i) => h.hour === i && h.visitors === 0 && h.games === 0 && h.aiGames === 0));
  assert.deepEqual(r.places, []);
});

test("an unknown event type counts its browser as a visitor but adds to no other count", () => {
  const r = report([eventRow("2026-11-30T15:00:00Z", "a", "spun_the_wheel", { place: "cpu" })], [], ["2026-11-30"]);
  const d = r.days[0];
  assert.equal(d.visitors, 1);
  assert.deepEqual([d.newVisitors, d.returning, d.draftsStarted, d.draftsFinished, d.shares], [0, 0, 0, 0, 0]);
  assert.deepEqual(r.places, []);
});

test("events with no props count as signed-out visits, and a draft with no place is 'other'", () => {
  const r = report(
    [
      eventRow("2026-11-30T15:00:00Z", "a", "visit", null),
      eventRow("2026-11-30T15:01:00Z", "a", "draft_started", null),
    ],
    [],
    ["2026-11-30"],
  );
  const d = r.days[0];
  assert.deepEqual([d.visitors, d.signedIn, d.newVisitors, d.draftsStarted], [1, 0, 0, 1]);
  assert.deepEqual(r.places, [{ place: "other", drafts: 1 }]);
});

test("props of the wrong type don't count: signed_in 'yes', a numeric referrer", () => {
  const r = report(
    [eventRow("2026-11-30T15:00:00Z", "a", "visit", { signed_in: "yes", new_visitor: true, referrer: 5 })],
    [],
    ["2026-11-30"],
  );
  assert.equal(r.days[0].signedIn, 0);
  assert.deepEqual(r.days[0].referrers, []);
  assert.equal(r.days[0].newVisitors, 1);
});

test("browsers with no device don't change the phone share", () => {
  const r = report(
    [
      eventRow("2026-11-30T15:00:00Z", "a", "visit", {}, "phone"),
      eventRow("2026-11-30T15:00:00Z", "b", "visit", {}, null),
    ],
    [],
    ["2026-11-30"],
  );
  assert.equal(r.days[0].visitors, 2);
  assert.equal(r.days[0].phone, 1);
});
