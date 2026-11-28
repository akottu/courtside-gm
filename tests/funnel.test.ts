import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFunnelReport, type FunnelRow } from "@/domain/site/funnelReport";

const DAY = 86_400_000;
const NOW = Date.parse("2026-11-25T17:00:00Z");
const at = (daysAgo: number) => new Date(NOW - daysAgo * DAY).toISOString();
const row = (vid: string, event: string, daysAgo: number, props: Record<string, unknown> = {}): FunnelRow => ({
  at: at(daysAgo),
  vid,
  event,
  props,
  device: "phone",
});

test("funnel counts new visitors through each step and a week's return", () => {
  const rows: FunnelRow[] = [
    // a: new 10 days ago, drafts, finishes, shares, back 3 days later
    row("a", "visit", 10, { new_visitor: true, referrer: "reddit.com" }),
    row("a", "draft_started", 10, { place: "cpu" }),
    row("a", "draft_finished", 10, { place: "cpu" }),
    row("a", "shared", 10, { what: "card" }),
    row("a", "visit", 7, { new_visitor: false }),
    row("a", "came_back", 7, { days: 3 }),
    // b: new 9 days ago, starts but never finishes, never returns
    row("b", "visit", 9, { new_visitor: true }),
    row("b", "draft_started", 9, { place: "gauntlet" }),
    // c: new 2 days ago, bounces (too recent for the week cohort)
    row("c", "visit", 2, { new_visitor: true }),
    // d: played before tracking began, not counted as new
    row("d", "visit", 1, { new_visitor: true, known_before_tracking: true }),
    row("d", "draft_started", 1, { place: "cpu" }),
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
  assert.equal(r.referrers.find((x) => x.host === "reddit.com")?.visitors, 1);
  assert.equal(r.daily.length, 15);
});

test("events outside the window are left out of the counts", () => {
  const rows = [row("a", "visit", 40, { new_visitor: true }), row("a", "draft_started", 40)];
  const r = buildFunnelReport(rows, 7, NOW);
  assert.equal(r.funnel.arrived, 0);
  assert.equal(r.events, 0);
});
