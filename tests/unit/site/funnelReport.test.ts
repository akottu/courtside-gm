/**
 * Action: an admin opens /admin/funnel, and buildFunnelReport turns the raw
 * funnel_events rows (src/app/api/admin/funnel/route.ts) into the report for
 * the last `days` days, by Eastern day.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFunnelReport } from "@/domain/site/funnelReport";
import { DAY_MS, daysBefore, funnelRow } from "../../helpers/site";

const NOW = Date.parse("2026-11-25T17:00:00Z");
const ago = (days: number) => daysBefore(NOW, days);

// ── Happy path ────────────────────────────────────────────────────────────────

test("funnel counts new visitors through each step and a week's return", () => {
  const rows = [
    // a: new 10 days ago, drafts, finishes, shares, back 3 days later
    funnelRow("a", "visit", ago(10), { new_visitor: true, referrer: "reddit.com" }),
    funnelRow("a", "draft_started", ago(10), { place: "cpu" }),
    funnelRow("a", "draft_finished", ago(10), { place: "cpu" }),
    funnelRow("a", "shared", ago(10), { what: "card" }),
    funnelRow("a", "visit", ago(7), { new_visitor: false }),
    funnelRow("a", "came_back", ago(7), { days: 3 }),
    // b: new 9 days ago, starts but never finishes, never returns
    funnelRow("b", "visit", ago(9), { new_visitor: true }),
    funnelRow("b", "draft_started", ago(9), { place: "gauntlet" }),
    // c: new 2 days ago, bounces (too recent for the week cohort)
    funnelRow("c", "visit", ago(2), { new_visitor: true }),
    // d: played before tracking began, not counted as new
    funnelRow("d", "visit", ago(1), { new_visitor: true, known_before_tracking: true }),
    funnelRow("d", "draft_started", ago(1), { place: "cpu" }),
  ];
  const r = buildFunnelReport(rows, 14, NOW);
  assert.deepEqual(r.funnel, {
    arrived: 3,
    started: 2,
    finished: 1,
    shared: 1,
    cameBack: 1,
    weekCohort: 2,
    cameBackWeek: 1,
  });
  assert.equal(r.visitors, 4);
  assert.equal(r.newVisitors, 3);
  assert.deepEqual(
    r.places.find((p) => p.place === "cpu"),
    { place: "cpu", started: 2, finished: 1 },
  );
  assert.equal(r.referrers[0].host, "direct");
  // b and c arrived with no referrer; d (known before tracking) isn't a new arrival.
  assert.equal(r.referrers.find((x) => x.host === "direct")?.visitors, 2);
  assert.equal(r.referrers.find((x) => x.host === "reddit.com")?.visitors, 1);
  assert.equal(r.daily.length, 15);
});

test("a new visitor who comes back more than a week after arriving counts as came back, not came back within the week", () => {
  const rows = [
    funnelRow("late", "visit", ago(12), { new_visitor: true }),
    funnelRow("late", "came_back", ago(4), { days: 8 }), // 8 days after arriving
  ];
  const r = buildFunnelReport(rows, 14, NOW);
  assert.equal(r.funnel.weekCohort, 1);
  assert.equal(r.funnel.cameBack, 1);
  assert.equal(r.funnel.cameBackWeek, 0);
});

test("each event lands on its Eastern day: 03:30 UTC counts on the day before", () => {
  // 2026-11-25T03:30Z is 10:30 PM on Nov 24 in New York.
  const rows = [funnelRow("a", "draft_started", "2026-11-25T03:30:00Z", { place: "cpu" })];
  const r = buildFunnelReport(rows, 3, NOW);
  assert.deepEqual(
    r.daily.filter((d) => d.started > 0).map((d) => d.day),
    ["2026-11-24"],
  );
});

test("the daily rows run newest first, one per Eastern day of the window", () => {
  const r = buildFunnelReport([], 3, NOW);
  assert.deepEqual(
    r.daily.map((d) => d.day),
    ["2026-11-25", "2026-11-24", "2026-11-23", "2026-11-22"],
  );
});

test("visitors are counted once per device type, with no device shown as unknown", () => {
  const rows = [
    funnelRow("a", "visit", ago(1), {}, "phone"),
    funnelRow("a", "draft_started", ago(1), {}, "phone"),
    funnelRow("b", "visit", ago(1), {}, "desktop"),
    funnelRow("c", "visit", ago(1), {}, null),
  ];
  const r = buildFunnelReport(rows, 7, NOW);
  assert.deepEqual(
    [...r.devices].sort((x, y) => x.device.localeCompare(y.device)),
    [
      { device: "desktop", visitors: 1 },
      { device: "phone", visitors: 1 },
      { device: "unknown", visitors: 1 },
    ],
  );
});

// ── Sad path: valid rows that don't count ─────────────────────────────────────

test("events outside the window are left out of the counts", () => {
  const rows = [funnelRow("a", "visit", ago(40), { new_visitor: true }), funnelRow("a", "draft_started", ago(40))];
  const r = buildFunnelReport(rows, 7, NOW);
  assert.equal(r.funnel.arrived, 0);
  assert.equal(r.events, 0);
});

test("a visitor first seen before the window is a visitor in it, but not a new arrival", () => {
  const rows = [
    funnelRow("old", "visit", ago(20), { new_visitor: true }),
    funnelRow("old", "visit", ago(2), { new_visitor: false }),
    funnelRow("old", "draft_started", ago(2), { place: "cpu" }),
  ];
  const r = buildFunnelReport(rows, 7, NOW);
  assert.equal(r.visitors, 1);
  assert.equal(r.funnel.arrived, 0);
  assert.equal(r.funnel.started, 0);
});

test(
  "on the night after clocks spring forward, the daily rows still include the day before",
  { todo: "violations.md: Funnel report skips a day after clocks spring forward" },
  () => {
    // 2026-03-09T04:30Z is 12:30 AM on Mar 9 in New York (EDT since Mar 8, 2 AM).
    const now = Date.parse("2026-03-09T04:30:00Z");
    const rows = [funnelRow("a", "draft_started", "2026-03-08T15:00:00Z", { place: "cpu" })];
    const r = buildFunnelReport(rows, 3, now);
    assert.deepEqual(
      r.daily.map((d) => d.day),
      ["2026-03-09", "2026-03-08", "2026-03-07", "2026-03-06"],
    );
    assert.equal(r.daily.find((d) => d.day === "2026-03-08")?.started, 1);
  },
);

// ── Invalid input: empty, unknown or malformed rows ───────────────────────────

test("no events gives an all-zero report with an empty row for every day", () => {
  const r = buildFunnelReport([], 7, NOW);
  assert.equal(r.events, 0);
  assert.equal(r.visitors, 0);
  assert.deepEqual(r.funnel, {
    arrived: 0,
    started: 0,
    finished: 0,
    shared: 0,
    cameBack: 0,
    weekCohort: 0,
    cameBackWeek: 0,
  });
  assert.deepEqual([r.places, r.referrers, r.devices, r.shares], [[], [], [], []]);
  assert.equal(r.daily.length, 8);
  assert.ok(r.daily.every((d) => d.visitors === 0 && d.started === 0 && d.finished === 0 && d.shared === 0));
});

test("an unknown event type counts its visitor but no funnel step", () => {
  const r = buildFunnelReport([funnelRow("a", "spun_the_wheel", ago(1), { place: "cpu" })], 7, NOW);
  assert.equal(r.events, 1);
  assert.equal(r.visitors, 1);
  assert.deepEqual(r.places, []);
  assert.deepEqual(r.shares, []);
  assert.ok(r.daily.every((d) => d.started === 0 && d.finished === 0 && d.shared === 0));
});

test("props of the wrong type fall back: a non-string place or share is 'other', a non-string referrer is direct", () => {
  const rows = [
    funnelRow("a", "visit", ago(1), { new_visitor: true, referrer: 42 }),
    funnelRow("a", "draft_started", ago(1), { place: 7 }),
    funnelRow("a", "shared", ago(1), { what: ["card"] }),
  ];
  const r = buildFunnelReport(rows, 7, NOW);
  assert.deepEqual(r.places, [{ place: "other", started: 1, finished: 0 }]);
  assert.deepEqual(r.shares, [{ what: "other", count: 1 }]);
  assert.deepEqual(r.referrers, [{ host: "direct", visitors: 1 }]);
});

test('a visit with new_visitor "true" as a string is not a new arrival', () => {
  const r = buildFunnelReport([funnelRow("a", "visit", ago(1), { new_visitor: "true" })], 7, NOW);
  assert.equal(r.funnel.arrived, 0);
  assert.equal(r.newVisitors, 0);
});

test("a row with an unreadable time is left out instead of breaking the report", () => {
  const rows = [funnelRow("a", "visit", "not a date", { new_visitor: true }), funnelRow("b", "visit", ago(1))];
  const r = buildFunnelReport(rows, 7, NOW);
  assert.equal(r.events, 1);
  assert.equal(r.funnel.arrived, 0);
});

test("an event exactly `days` days before now is inside the window", () => {
  const r = buildFunnelReport([funnelRow("a", "visit", new Date(NOW - 7 * DAY_MS).toISOString())], 7, NOW);
  assert.equal(r.events, 1);
});
