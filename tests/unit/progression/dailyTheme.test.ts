// Today's Daily Draft (dailyTheme): one pool per Eastern day, the same for everyone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyTheme } from "@/domain/progression/dailyThemes";

// The daily draft page refuses a pool smaller than this (src/app/draft/page.tsx).
const DAILY_DRAFT_MIN_POOL = 10;
const noonEastern = (dayOffset: number, from = Date.UTC(2026, 0, 1, 17)) => new Date(from + dayOffset * 86_400_000);

// ── Happy ────────────────────────────────────────────────────────────

test("any two instants on the same Eastern day get the same theme, date and players", () => {
  const morning = dailyTheme(new Date("2026-11-28T14:00:00Z"));
  const lateNight = dailyTheme(new Date("2026-11-29T04:30:00Z"));
  assert.equal(morning.theme.id, lateNight.theme.id);
  assert.equal(morning.dateLabel, lateNight.dateLabel);
  assert.deepEqual(
    morning.pool.map((p) => p.id),
    lateNight.pool.map((p) => p.id),
  );
});

test("the date label is the Eastern date, in winter and in summer", () => {
  // 04:30 UTC on Nov 29 is 11:30pm on Nov 28 in New York; 05:30 is 12:30am Nov 29.
  assert.equal(dailyTheme(new Date("2026-11-29T04:30:00Z")).dateLabel, "2026-11-28");
  assert.equal(dailyTheme(new Date("2026-11-29T05:30:00Z")).dateLabel, "2026-11-29");
  // Daylight time: 03:30 UTC on Jul 5 is 11:30pm on Jul 4 in New York.
  assert.equal(dailyTheme(new Date("2026-07-05T03:30:00Z")).dateLabel, "2026-07-04");
});

test("every day for a year gets a pool big enough for the daily draft", () => {
  for (let i = 0; i < 365; i++) {
    const day = dailyTheme(noonEastern(i));
    assert.ok(day.pool.length >= DAILY_DRAFT_MIN_POOL, `${day.dateLabel}: ${day.theme.id} has ${day.pool.length}`);
  }
});

test("the theme changes from one day to the next, for a year", () => {
  let prev = dailyTheme(noonEastern(0)).theme.id;
  for (let i = 1; i < 365; i++) {
    const id = dailyTheme(noonEastern(i)).theme.id;
    assert.notEqual(id, prev, `day ${i}`);
    prev = id;
  }
});

// Sad path doesn't apply: every instant has a Daily Draft.

// ── Invalid input ────────────────────────────────────────────────────

test(
  "an invalid date is refused with a RangeError rather than giving a theme",
  { todo: "violations.md: dailyTheme crashes on an invalid date" },
  () => {
    assert.throws(() => dailyTheme(new Date("nope")), RangeError);
  },
);
