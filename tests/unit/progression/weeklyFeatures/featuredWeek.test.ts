/**
 * Action: the week the home page features is found from the clock (src/domain/progression/weeklyFeatures
 * featuredWeek): last week, Monday midnight to Monday midnight Eastern, keyed by its Monday.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { featuredWeek } from "@/domain/progression/weeklyFeatures";

// ── Happy path ────────────────────────────────────────────────────────────────

test("on a Sunday night the featured week is the one before this one", () => {
  const w = featuredWeek(new Date("2026-12-27T21:00:00-05:00"));
  assert.deepEqual(
    [w.ref, w.from.toISOString(), w.to.toISOString()],
    ["2026-12-14", "2026-12-14T05:00:00.000Z", "2026-12-21T05:00:00.000Z"],
  );
});

test("just after midnight Monday Eastern, the week that just closed is featured", () => {
  assert.equal(featuredWeek(new Date("2026-12-28T00:05:00-05:00")).ref, "2026-12-21");
  // A minute before, it's still Sunday Eastern (Monday in UTC).
  assert.equal(featuredWeek(new Date("2026-12-27T23:59:00-05:00")).ref, "2026-12-14");
});

test("across the change to daylight time the week is still Monday to Monday Eastern", () => {
  const w = featuredWeek(new Date("2027-03-17T12:00:00-04:00"));
  assert.deepEqual(
    [w.ref, w.from.toISOString(), w.to.toISOString()],
    ["2027-03-08", "2027-03-08T05:00:00.000Z", "2027-03-15T04:00:00.000Z"],
  );
});

// Sad path n/a: every instant is in some week. Invalid input n/a: takes a Date from the server's clock.
