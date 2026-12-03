// Whether a saved game is a fair Mode of the Week try (countsForWeek;
// src/domain/progression/modeOfTheWeek.ts): the week's mode and pool, saved
// after the try opened, and not long after the week closed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countsForWeek, modeWeekById } from "@/domain/progression/modeOfTheWeek";

const week = modeWeekById("2026-12-03")!;
const started = "2026-12-05T12:00:00Z";
const game = (over: Partial<{ mode: string; category: string; played_at: string }> = {}) => ({
  mode: week.mode,
  category: week.pool,
  played_at: "2026-12-05T12:20:00Z",
  ...over,
});

// ── Happy ────────────────────────────────────────────────────────────

test("the week's mode and pool, finished after the try started, counts", () => {
  assert.equal(countsForWeek(week, game(), started), true);
});

test("a try started just before the reset may finish just after it", () => {
  assert.equal(countsForWeek(week, game({ played_at: "2026-12-10T05:30:00Z" }), "2026-12-10T04:50:00Z"), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("another mode or another pool doesn't count", () => {
  assert.equal(countsForWeek(week, game({ mode: "falling-price-x" }), started), false);
  assert.equal(countsForWeek(week, game({ category: "not-the-pool" }), started), false);
});

test("a game saved before the try started doesn't count", () => {
  assert.equal(countsForWeek(week, game({ played_at: "2026-12-05T11:59:00Z" }), started), false);
});

test("a game saved long after the week closed doesn't count", () => {
  assert.equal(countsForWeek(week, game({ played_at: "2026-12-11T05:00:00Z" }), started), false);
});
