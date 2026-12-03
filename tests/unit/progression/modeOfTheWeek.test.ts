// Which Mode of the Week is on (currentModeWeek, previousModeWeek, modeWeekById,
// openModeWeek; src/domain/progression/modeOfTheWeek.ts): weeks turn over
// Thursday 12:00 AM Eastern, rotate through every mode, and each week's pool
// is big enough for its mode.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  currentModeWeek,
  MODE_WEEK_MODES,
  modeWeekById,
  openModeWeek,
  previousModeWeek,
} from "@/domain/progression/modeOfTheWeek";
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

test("the mode rotates: consecutive weeks differ and every mode comes up", () => {
  const start = Date.parse("2026-12-05T12:00:00Z");
  const modes = MODE_WEEK_MODES.map((_, i) => currentModeWeek(new Date(start + i * WEEK_MS)).mode);
  assert.equal(new Set(modes).size, MODE_WEEK_MODES.length);
});

test("every week's pool fits its mode, and its draft is the same for everyone (same id, same week)", () => {
  const start = Date.parse("2026-12-05T12:00:00Z");
  for (let i = 0; i < 60; i++) {
    const w = currentModeWeek(new Date(start + i * WEEK_MS));
    assert.ok(getPool(w.pool).length >= poolPlayersNeeded(w.mode), `${w.id} ${w.mode} ${w.pool}`);
    assert.deepEqual(modeWeekById(w.id), w);
  }
});

test("a mode page's ?week= opens this week's run, for this week's mode only", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const w = currentModeWeek(now);
  assert.equal(openModeWeek(w.mode, w.id, now)?.id, w.id);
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
