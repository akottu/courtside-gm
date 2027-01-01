// Which Mode of the Week is on (currentModeWeek, previousModeWeek, modeWeekById,
// modeWeekDay, openModeWeek; src/domain/progression/modeOfTheWeek.ts): weeks
// turn over Thursday 12:00 AM Eastern and rotate through every mode; each day
// uses the Daily Draft's pool, or a big one when that's too small for the mode.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  currentModeWeek,
  dayInWeek,
  DAILY_MODE_FROM,
  MODE_WEEK_JOINERS,
  MODE_WEEK_MODES,
  modeWeekById,
  modeWeekRotation,
  modeWeekDay,
  openModeWeek,
  previousModeWeek,
} from "@/domain/progression/modeOfTheWeek";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { getPool } from "@/domain/players/pools";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";

const WEEK_MS = 7 * 24 * 3_600_000;

// ── Happy ────────────────────────────────────────────────────────────

test("Wednesday 11:59 PM Eastern is still last week; Thursday 12:00 AM starts the new one", () => {
  // Thu Dec 3, 2026 00:00 EST = 05:00 UTC.
  assert.equal(currentModeWeek(new Date("2026-12-03T04:59:00Z")).id, "2026-11-26");
  assert.equal(currentModeWeek(new Date("2026-12-03T05:00:00Z")).id, "2026-12-03");
  assert.equal(currentModeWeek(new Date("2026-12-09T23:00:00Z")).id, "2026-12-03");
});

test("the reset follows daylight saving (midnight EDT is 04:00 UTC)", () => {
  assert.equal(currentModeWeek(new Date("2027-06-10T03:59:00Z")).id, "2027-06-03");
  const w = currentModeWeek(new Date("2027-06-10T04:00:00Z"));
  assert.equal(w.id, "2027-06-10");
  assert.equal(w.startsAt.toISOString(), "2027-06-10T04:00:00.000Z");
});

test("a week ends where the next starts, and the previous week is the one before", () => {
  const w = currentModeWeek(new Date("2026-12-05T12:00:00Z"));
  assert.equal(w.endsAt.toISOString(), "2026-12-10T05:00:00.000Z");
  assert.equal(previousModeWeek(new Date("2026-12-05T12:00:00Z")).id, "2026-11-26");
});

test("the mode rotates: consecutive weeks differ and every mode comes up, new ones included", () => {
  const last = MODE_WEEK_JOINERS.map((j) => j.from)
    .sort()
    .at(-1)!;
  const start = Date.parse(`${last}T12:00:00Z`);
  const rotation = modeWeekRotation(last);
  const modes = rotation.map((_, i) => currentModeWeek(new Date(start + i * WEEK_MS)).mode);
  assert.equal(new Set(modes).size, rotation.length);
});

test("modes joining later never change a week before they join (this week and last keep theirs)", () => {
  const before = (id: string) => {
    const n = Math.round(Date.parse(`${id}T00:00:00Z`) / WEEK_MS);
    return MODE_WEEK_MODES[n % MODE_WEEK_MODES.length];
  };
  for (const id of ["2026-11-26", "2026-12-03", "2026-12-10"]) assert.equal(modeWeekById(id)!.mode, before(id), id);
  for (const j of MODE_WEEK_JOINERS) {
    assert.equal(new Date(`${j.from}T12:00:00Z`).getUTCDay(), 4, `${j.from} is a Thursday`);
    for (const m of j.modes) {
      assert.ok(!modeWeekRotation("2026-12-10").includes(m), `${m} not before ${j.from}`);
      assert.ok(modeWeekRotation(j.from).includes(m), `${m} from ${j.from}`);
    }
  }
});

test("before the Daily Mode, each day uses the Daily Draft's pool when it's big enough for the mode, and every day's pool fits", () => {
  const start = Date.parse("2026-12-05T17:00:00Z");
  let mirrored = 0;
  for (let i = 0; ; i++) {
    const at = new Date(start + i * 24 * 3_600_000);
    const day = at.toISOString().slice(0, 10);
    if (day >= DAILY_MODE_FROM) break; // from then each day has its own pool (dailyModeRotation.test.ts)
    const run = modeWeekDay(currentModeWeek(at), day);
    assert.ok(getPool(run.pool).length >= poolPlayersNeeded(run.mode), `${day} ${run.mode} ${run.pool}`);
    const daily = dailyTheme(at).theme.id;
    if (getPool(daily).length >= poolPlayersNeeded(run.mode)) {
      assert.equal(run.pool, daily, day);
      mirrored++;
    }
  }
  assert.ok(mirrored > 20, `${mirrored} of the 28 days`);
});

test("a day's draft is the same for everyone: same week and day, same pool and seed; another day, another seed", () => {
  const week = modeWeekById("2026-12-03")!;
  assert.deepEqual(modeWeekDay(week, "2026-12-05"), modeWeekDay(modeWeekById("2026-12-03")!, "2026-12-05"));
  assert.notEqual(modeWeekDay(week, "2026-12-05").seed, modeWeekDay(week, "2026-12-06").seed);
});

test("Wednesday is the week's last day and the Thursday after starts the next", () => {
  const week = modeWeekById("2026-12-03")!;
  assert.equal(dayInWeek(week, "2026-12-03"), true);
  assert.equal(dayInWeek(week, "2026-12-09"), true);
  assert.equal(dayInWeek(week, "2026-12-10"), false);
  assert.equal(dayInWeek(week, "2026-12-02"), false);
});

test("a mode page's ?week= opens this week's run, for this week's mode only", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const w = currentModeWeek(now);
  const run = openModeWeek(w.mode, w.id, now);
  assert.equal(run?.id, w.id);
  assert.equal(run?.day, "2026-12-05");
  const other = MODE_WEEK_MODES.find((m) => m !== w.mode)!;
  assert.equal(openModeWeek(other, w.id, now), null);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("last week's id no longer opens a run", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const last = previousModeWeek(now);
  assert.equal(openModeWeek(last.mode, last.id, now), null);
  assert.equal(openModeWeek("blacktop", null, now), null);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an id that isn't a Thursday's date is no week", () => {
  for (const id of ["2026-12-04", "2026-13-03", "2026-02-31", "2026-12-3", "x", ""])
    assert.equal(modeWeekById(id), null, id);
});
