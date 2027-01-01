/**
 * Action: the Daily Mode picks each day's mode, opponent level and pool (src/domain/progression/modeOfTheWeek.ts:
 * modeWeekDay, dailyModeOf, dailyModePool). From DAILY_MODE_FROM each day has its own; before it a week shared one.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DAILY_MODE_FROM,
  dailyModeOf,
  dailyModeRotation,
  modeWeekDay,
  modeWeekOfDay,
} from "@/domain/progression/modeOfTheWeek";
import { BOARD_LEVELS } from "@/domain/progression/boardLevels";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import { poolSize } from "@/domain/players/pools";
import { STABLE_POOLS } from "@/domain/players/stablePools";

const dayAfter = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const run = (day: string) => modeWeekDay(modeWeekOfDay(day), day);
const dailyPool = (day: string) => dailyTheme(new Date(`${day}T17:00:00Z`)).theme.id;

test("days before the switch keep their week's mode and level, on the Daily Draft's pool", () => {
  for (const day of ["2026-12-31", "2027-01-01"]) {
    const r = run(day);
    assert.equal(r.mode, modeWeekOfDay(day).mode);
    assert.equal(r.cpu, modeWeekOfDay(day).cpu);
    assert.equal(r.pool, dailyPool(day));
  }
});

test("the days already announced keep their modes (changing the rotation would change days under way)", () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((n) => run(dayAfter(DAILY_MODE_FROM, n)).mode),
    ["blacktop", "sunk-cost", "nomination", "downhill"],
  );
});

test("each cycle plays every mode once, and no mode is played two days running", () => {
  const modes = dailyModeRotation(DAILY_MODE_FROM);
  // 150 cycles: enough that a shuffle would start with the mode before it dozens of times if that weren't prevented.
  const days = Array.from({ length: modes.length * 150 }, (_, n) => dailyModeOf(dayAfter(DAILY_MODE_FROM, n)));
  for (let c = 0; c < 150; c++)
    assert.deepEqual([...days.slice(c * modes.length, (c + 1) * modes.length)].sort(), [...modes].sort(), `cycle ${c}`);
  days.forEach((m, i) => i > 0 && assert.notEqual(m, days[i - 1], `days ${i - 1} and ${i}`));
  // Shuffled, not a fixed order: the second cycle isn't the first again.
  assert.notDeepEqual(days.slice(modes.length, 2 * modes.length), days.slice(0, modes.length));
});

test("each day's pool fits its mode and is never that day's Daily Draft pool", () => {
  let bigDailies = 0;
  for (let n = 0; n < 1500; n++) {
    const day = dayAfter(DAILY_MODE_FROM, n);
    const r = run(day);
    if (STABLE_POOLS.includes(dailyPool(day))) bigDailies++;
    assert.notEqual(r.pool, dailyPool(day), day);
    assert.ok(poolSize(r.pool) >= poolPlayersNeeded(r.mode), `${day}: ${r.pool} is too small for ${r.mode}`);
  }
  assert.ok(bigDailies > 100, "many of these days' Daily Draft pools could have been picked, so the check has teeth");
});

test("each day's opponent is drawn from the Daily Mode's range, the same for everyone that day", () => {
  const levels = new Set<string>();
  for (let n = 0; n < 60; n++) {
    const day = dayAfter(DAILY_MODE_FROM, n);
    assert.ok((BOARD_LEVELS.modeWeek as readonly string[]).includes(run(day).cpu), day);
    assert.equal(run(day).cpu, run(day).cpu);
    levels.add(run(day).cpu);
  }
  assert.ok(levels.size > 1, "the level changes from day to day");
  // Within one week too: it's the day's level, not the week's.
  const week = [0, 1, 2, 3, 4, 5, 6].map((n) => run(dayAfter("2027-01-07", n)).cpu);
  assert.ok(new Set(week).size > 1, `one level all week: ${week.join(", ")}`);
});

test("a day before the switch, or something that isn't a day, has no daily mode", () => {
  assert.throws(() => dailyModeOf("2027-01-01"), /not a Daily Mode day/);
  assert.throws(() => dailyModeOf("tomorrow"), /not a Daily Mode day/);
});
