// The Weekly Mode's days (src/domain/progression/modeOfTheWeek.ts): which weeks pay each day, the day before a
// day, when a day ends, and the week a day falls in.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MODE_WEEK_DAILY_FROM,
  dayBefore,
  dayEndsAt,
  modeWeekOfDay,
  paysDaily,
} from "@/domain/progression/modeOfTheWeek";

test("weeks from the switch on pay each day; earlier weeks paid their best days at the end", () => {
  assert.equal(paysDaily(MODE_WEEK_DAILY_FROM), true);
  assert.equal(paysDaily("2027-01-07"), true);
  assert.equal(paysDaily("2026-12-24"), false);
});

test("the day before a day crosses months and years", () => {
  assert.equal(dayBefore("2026-12-31"), "2026-12-30");
  assert.equal(dayBefore("2027-01-01"), "2026-12-31");
  assert.equal(dayBefore("2027-03-01"), "2027-02-28");
});

test("a day ends at the next midnight Eastern, in winter and in summer", () => {
  assert.equal(dayEndsAt("2026-12-31").toISOString(), "2027-01-01T05:00:00.000Z");
  assert.equal(dayEndsAt("2027-07-04").toISOString(), "2027-07-05T04:00:00.000Z");
});

test("a day belongs to the week that starts on the Thursday on or before it", () => {
  assert.equal(modeWeekOfDay("2026-12-31").id, "2026-12-31");
  assert.equal(modeWeekOfDay("2027-01-06").id, "2026-12-31");
  assert.equal(modeWeekOfDay("2026-12-30").id, "2026-12-24");
});

test("something that isn't a day is refused", () => {
  assert.throws(() => dayBefore("yesterday"));
  assert.throws(() => dayEndsAt("2026-13"));
});
