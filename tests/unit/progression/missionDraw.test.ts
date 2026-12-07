// Drawing a period's three missions (getMissions, getWeeklyMissions, getMonthlyMissions): the same for
// everyone, seeded by the period key. Periods before EVEN_DRAW_FROM keep the old (skewed) draw.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DEC_REWORK_FROM,
  EVEN_DRAW_FROM,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  type Mission,
} from "@/domain/progression/missions";
import { dayKeys, monthKeys, weekKeys } from "../../helpers/progression";

const ids = (ms: Mission[]) => ms.map((m) => m.id);

/** How often each mission id is drawn across `periods`. */
function tally(periods: string[], draw: (p: string) => Mission[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of periods) for (const m of draw(p)) counts.set(m.id, (counts.get(m.id) ?? 0) + 1);
  return counts;
}

// Each range starts before the cutover and runs well past it, so both draws are covered.
const KINDS = [
  ["daily", getMissions, dayKeys("2026-06-01", 400)],
  ["weekly", getWeeklyMissions, weekKeys("2026-06-01", 120)],
  ["monthly", getMonthlyMissions, monthKeys(2026, 60)],
] as const;

// ── Happy ────────────────────────────────────────────────────────────

for (const [kind, draw, keys] of KINDS) {
  test(`${kind}: every period draws exactly 3 different missions`, () => {
    for (const k of keys) {
      const ms = draw(k);
      assert.equal(ms.length, 3, k);
      assert.ok(
        ms.every((m) => m !== undefined),
        k,
      );
      assert.equal(new Set(ids(ms)).size, 3, k);
    }
  });

  test(`${kind}: drawing the same period twice gives the same missions in the same order`, () => {
    for (const k of keys) assert.deepEqual(ids(draw(k)), ids(draw(k)), k);
  });

  test(`${kind}: different periods do not all draw the same missions`, () => {
    assert.ok(new Set(keys.map((k) => ids(draw(k)).join(","))).size > 1);
  });
}

test("periods before the even draw keep exactly the missions they were first given", () => {
  // Recorded from the original draw. Each kind's last period before the cutover is included.
  assert.deepEqual(ids(getMissions("2026-11-29")), ["game7-win", "budget-win", "pvp-win"]);
  assert.deepEqual(ids(getMissions("2026-12-01")), ["analyst-win", "win-3", "win-5"]);
  // Dec 8-14 were drawn again (before they began) when the Dec 2026 missions were added; Dec 7 and earlier weren't.
  assert.deepEqual(ids(getMissions("2026-12-07")), ["decade-win", "modern-win", "perfect-day"]);
  assert.deepEqual(ids(getMissions("2026-12-14")), ["off-script-3", "analyst-win", "comeback"]);
  assert.deepEqual(ids(getWeeklyMissions("2026-W11-23")), ["w-win-15", "w-game7-2", "w-awards-2"]);
  assert.deepEqual(ids(getWeeklyMissions("2026-W11-30")), ["w-win-15", "w-pvp-win-3", "w-pvp-10"]);
  assert.deepEqual(ids(getWeeklyMissions("2026-W12-07")), ["w-legends", "w-gauntlet-5", "w-daily-win-3"]);
  assert.deepEqual(ids(getMonthlyMissions("2026-11")), ["m-pvp-wins-15", "m-days-20", "m-daily-15"]);
  assert.deepEqual(ids(getMonthlyMissions("2026-12")), ["m-play-75", "m-days-20", "m-challenge-weeks-4"]);
});

test("the first period of each kind under the even draw gets its recorded missions", () => {
  // Recorded from the even draw when it shipped; the cutover period itself is drawn the new way.
  // Re-recorded (before any of them began) with the missions added for Dec 2026.
  assert.deepEqual(ids(getMissions(EVEN_DRAW_FROM.day)), ["comeback", "sweep", "legends-win"]);
  assert.deepEqual(ids(getWeeklyMissions(EVEN_DRAW_FROM.week)), ["w-game7-2", "w-play-20", "w-mode-wins-3"]);
  assert.deepEqual(ids(getMonthlyMissions(EVEN_DRAW_FROM.month)), ["m-mode-wins-6", "m-daily-15", "m-puzzles-20"]);
});

/**
 * Every mission in a pool, read from the source file rather than from the draw, so a mission the draw
 * never picks still shows up as missing. Each entry is `[id, since, until]` (the period keys, read
 * from the constants they name when they aren't written out).
 */
function poolFromSource(pool: string): [string, string | undefined, string | undefined][] {
  const start = MISSIONS_SOURCE.indexOf(`const ${pool}: MissionDef[] = [`);
  assert.ok(start >= 0, `${pool} not found in missions.ts`);
  const body = MISSIONS_SOURCE.slice(start, MISSIONS_SOURCE.indexOf("\n];", start));
  const entries = body.split(/\n  \{\n(?: +\/\/.*\n)*/).slice(1);
  const period = (e: string, field: string) => {
    const raw = new RegExp(`^    ${field}: (.+),$`, "m").exec(e)?.[1];
    if (!raw) return undefined;
    if (raw.startsWith('"')) return JSON.parse(raw) as string;
    const [obj, key] = raw.split(".");
    const consts: Record<string, Record<string, string>> = {
      DEC_REWORK_FROM,
      RETIRED_AFTER: { day: "2026-12-07", week: "2026-W12-07" },
    };
    return consts[obj]?.[key];
  };
  const parsed = entries.map((e): [string, string | undefined, string | undefined] => [
    /^    id: "([^"]+)",$/m.exec(e)![1],
    period(e, "since"),
    period(e, "until"),
  ]);
  assert.ok(parsed.length >= 3, `${pool}: ${parsed.length} missions read`);
  return parsed;
}
const MISSIONS_SOURCE = readFileSync(join(process.cwd(), "src/domain/progression/missions.ts"), "utf8");

for (const [kind, pool, draw, keys] of [
  ["daily", "ALL_MISSIONS", getMissions, dayKeys(EVEN_DRAW_FROM.day, 3650)],
  ["weekly", "ALL_WEEKLY_MISSIONS", getWeeklyMissions, weekKeys("2026-12-14", 2600)],
  ["monthly", "ALL_MONTHLY_MISSIONS", getMonthlyMissions, monthKeys(2027, 1200)],
] as const) {
  test(`${kind}: from the cutover, every mission in the pool comes up within 25% of an even share`, () => {
    assert.equal(
      keys[0],
      { daily: EVEN_DRAW_FROM.day, weekly: EVEN_DRAW_FROM.week, monthly: EVEN_DRAW_FROM.month }[kind],
    );
    const eligible = poolFromSource(pool)
      .filter(([, since, until]) => (!since || since <= keys[0]) && (!until || until >= keys[0]))
      .map(([id]) => id);
    const counts = tally(keys, draw);
    const expected = (keys.length * 3) / eligible.length;
    for (const id of eligible) {
      const n = counts.get(id) ?? 0;
      assert.ok(n > expected * 0.75 && n < expected * 1.25, `${id}: ${n} draws, expected about ${expected.toFixed(0)}`);
    }
    assert.deepEqual(
      Array.from(counts.keys()).filter((id) => !eligible.includes(id)),
      [],
      "drawn but not in the pool",
    );
  });
}

test("missions added on 2026-11-27 are drawn on some day from then on", () => {
  assert.ok(dayKeys("2026-11-27", 200).some((d) => getMissions(d).some((m) => m.since)));
});

test("missions added for the week of Nov 30 are drawn in some week after it, including 2027 weeks", () => {
  assert.ok(weekKeys("2026-11-30", 60).some((w) => getWeeklyMissions(w).some((m) => m.since)));
  assert.ok(weekKeys("2027-01-04", 60).some((w) => getWeeklyMissions(w).some((m) => m.since)));
});

// ── Sad ──────────────────────────────────────────────────────────────

// Monthly missions have no "since" yet, so only daily and weekly are checked.
for (const [kind, draw, keys] of KINDS.slice(0, 2)) {
  test(`${kind}: a mission is never drawn in a period before its "since" period`, () => {
    for (const k of keys) {
      for (const m of draw(k)) assert.ok(!m.since || m.since <= k, `${m.id} drawn in ${k}, since ${m.since}`);
    }
  });
}

// Invalid input doesn't apply: period keys come only from currentDay/currentWeek/currentMonth on the
// server and in the missions panel, never from a request.
