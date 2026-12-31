// The Daily Mode (modeWeekDay, openModeWeek; src/domain/progression/modeOfTheWeek.ts): from MODE_DAILY_FROM each
// Eastern day has its own mode and CPU level, the next mode in the rotation each day; days before it keep their
// week's mode, so a day already played never changes.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  currentModeWeekDay,
  MODE_DAILY_FROM,
  modeWeekById,
  modeWeekDay,
  modeWeekOfDay,
  modeWeekRotation,
  openModeWeek,
} from "@/domain/progression/modeOfTheWeek";
import { BOARD_LEVELS } from "@/domain/progression/boardLevels";
import { getPool } from "@/domain/players/pools";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";

const DAY_MS = 24 * 3_600_000;
const dayAt = (i: number) =>
  new Date(Date.parse(`${MODE_DAILY_FROM}T17:00:00Z`) + i * DAY_MS).toISOString().slice(0, 10);
const run = (day: string) => modeWeekDay(modeWeekOfDay(day), day);

// ── Happy ────────────────────────────────────────────────────────────

test("from the first Daily Mode day, consecutive days play different modes", () => {
  for (let i = 0; i < 30; i++) assert.notEqual(run(dayAt(i)).mode, run(dayAt(i + 1)).mode, dayAt(i));
});

test("every mode in the rotation comes up within one lap of days", () => {
  const rotation = modeWeekRotation(modeWeekOfDay(dayAt(0)).id);
  const modes = new Set(rotation.map((_, i) => run(dayAt(i)).mode));
  assert.equal(modes.size, rotation.length);
});

test("a day's mode is the same all day, from just after midnight to just before the next", () => {
  // Jan 2, 2027: midnight EST is 05:00 UTC.
  const early = currentModeWeekDay(new Date("2027-01-02T05:01:00Z"));
  const late = currentModeWeekDay(new Date("2027-01-03T04:59:00Z"));
  assert.equal(early.day, "2027-01-02");
  assert.equal(late.day, "2027-01-02");
  assert.equal(early.mode, late.mode);
  assert.equal(early.cpu, late.cpu);
  assert.notEqual(currentModeWeekDay(new Date("2027-01-03T05:01:00Z")).mode, early.mode);
});

test("each day's CPU is from the board's range, and each day's pool is big enough for its mode", () => {
  for (let i = 0; i < 40; i++) {
    const r = run(dayAt(i));
    assert.ok((BOARD_LEVELS.modeWeek as readonly string[]).includes(r.cpu), `${r.day} ${r.cpu}`);
    assert.ok(getPool(r.pool).length >= poolPlayersNeeded(r.mode), `${r.day} ${r.mode} in ${r.pool}`);
  }
});

test("a mode page's ?week= opens today's draft only for today's mode", () => {
  const now = new Date("2027-01-05T17:00:00Z");
  const today = currentModeWeekDay(now);
  assert.equal(openModeWeek(today.mode, today.id, now)?.day, "2027-01-05");
  const yesterdays = run("2027-01-04").mode;
  assert.equal(openModeWeek(yesterdays, today.id, now), null);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("days before the Daily Mode keep their week's mode and CPU (Dec 31, 2026 plays the week's)", () => {
  const week = modeWeekById("2026-12-31")!;
  const before = modeWeekDay(week, "2026-12-31");
  assert.equal(before.mode, week.mode);
  assert.equal(before.cpu, week.cpu);
});
