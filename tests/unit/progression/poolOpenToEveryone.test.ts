/**
 * poolOpenToEveryone (src/domain/progression/openPools.ts): whether a game's
 * pool is one everyone plays that day, so it's saved even for a player who
 * doesn't own it: the daily draft's pool (Standard), this week's challenge pool
 * (saved with its week), and the Mode of the Week's pool in its mode.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentModeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { poolOpenToEveryone } from "@/domain/progression/openPools";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";

/** Midday Eastern on days spread over a few weeks, so the daily, challenge and week pools differ between them. */
const DAYS = Array.from({ length: 21 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i, 17)));

/** Pools that day that are neither the daily's, the challenge's nor the Mode of the Week's. */
function otherPool(at: Date): string {
  const taken = new Set([
    dailyTheme(at).theme.id,
    currentChallenge(at).category as string,
    currentModeWeekDay(at).pool,
  ]);
  return ["modern-day", "all-stars", "clutch", "nba-75"].find((p) => !taken.has(p))!;
}

// ── Happy ───────────────────────────────────────────────────────────

test("the day's daily pool is open in Standard", () => {
  for (const at of DAYS) assert.equal(poolOpenToEveryone("standard", dailyTheme(at).theme.id, null, at), true);
});

test("the week's challenge pool is open in Standard for a game saved with that week", () => {
  for (const at of DAYS) {
    const c = currentChallenge(at);
    assert.equal(poolOpenToEveryone("standard", c.category, c.week, at), true);
  }
});

test("the Mode of the Week's pool is open in that mode", () => {
  for (const at of DAYS) {
    const day = currentModeWeekDay(at);
    assert.equal(poolOpenToEveryone(day.mode, day.pool, null, at), true);
  }
});

// ── Sad ─────────────────────────────────────────────────────────────

test("any other pool isn't open, in Standard or the Mode of the Week's mode", () => {
  for (const at of DAYS) {
    const pool = otherPool(at);
    assert.equal(poolOpenToEveryone("standard", pool, null, at), false, `${at.toISOString()} ${pool}`);
    assert.equal(poolOpenToEveryone(currentModeWeekDay(at).mode, pool, null, at), false);
  }
});

test("the daily's pool isn't open in another mode (unless it's the Mode of the Week's pool there)", () => {
  for (const at of DAYS) {
    const daily = dailyTheme(at).theme.id;
    const mode = ["blacktop", "mystery"].find((m) => m !== currentModeWeekDay(at).mode)!;
    assert.equal(poolOpenToEveryone(mode, daily, null, at), false);
  }
});

test("the challenge pool isn't open without the week, or with another week's id", () => {
  for (const at of DAYS) {
    const c = currentChallenge(at);
    if (c.category === dailyTheme(at).theme.id || c.category === currentModeWeekDay(at).pool) continue;
    assert.equal(poolOpenToEveryone("standard", c.category, null, at), false);
    assert.equal(poolOpenToEveryone("standard", c.category, "2020-W01", at), false);
  }
});

// ── Invalid ─────────────────────────────────────────────────────────

test("an unknown pool or mode is never open", () => {
  const at = DAYS[0];
  assert.equal(poolOpenToEveryone("standard", "no-such-pool", null, at), false);
  assert.equal(poolOpenToEveryone("no-such-mode", currentModeWeekDay(at).pool, null, at), false);
});
