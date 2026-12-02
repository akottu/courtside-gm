import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameRecord } from "@/domain/gameRecord";
import {
  EVEN_DRAW_FROM,
  checkMissions,
  dayStartUtc,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  monthStartUtc,
  weekStartUtc,
  type Mission,
} from "@/domain/progression/missions";
import { parseGmTitle } from "@/domain/progression/parseGmTitle";

const DAY_MS = 86_400_000;
const ids = (ms: Mission[]) => ms.map((m) => m.id).join(",");

function daysFrom(first: string, count: number): string[] {
  const start = Date.parse(`${first}T12:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(start + i * DAY_MS).toISOString().slice(0, 10));
}
const weekKey = (day: string) => `${day.slice(0, 4)}-W${day.slice(5, 7)}-${day.slice(8, 10)}`;

/** How often each mission id is drawn across `periods`. */
function tally(periods: string[], get: (p: string) => Mission[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of periods) for (const m of get(p)) counts.set(m.id, (counts.get(m.id) ?? 0) + 1);
  return counts;
}

// ── The draw ────────────────────────────────────────────────────────────

test("days before the even draw keep exactly the missions they had", () => {
  // Recorded from the draw as it was before the fix.
  assert.equal(ids(getMissions("2026-11-29")), "game7-win,budget-win,pvp-win");
  assert.equal(ids(getMissions("2026-12-01")), "analyst-win,win-3,win-5");
  assert.equal(ids(getWeeklyMissions("2026-W11-23")), "w-win-15,w-game7-2,w-awards-2");
  assert.equal(ids(getWeeklyMissions("2026-W11-30")), "w-win-15,w-pvp-win-3,w-pvp-10");
  assert.equal(ids(getMonthlyMissions("2026-11")), "m-pvp-wins-15,m-days-20,m-daily-15");
  assert.equal(ids(getMonthlyMissions("2026-12")), "m-play-75,m-days-20,m-challenge-weeks-4");
});

test("from the cutover, every daily mission comes up about equally often", () => {
  const days = daysFrom(EVEN_DRAW_FROM.day, 3650);
  const counts = tally(days, getMissions);
  const eligible = new Set(days.flatMap((d) => getMissions(d).map((m) => m.id)));
  const expected = (days.length * 3) / eligible.size;
  for (const [id, n] of Array.from(counts)) {
    assert.ok(n > expected * 0.75 && n < expected * 1.25, `${id}: ${n} draws, expected about ${expected.toFixed(0)}`);
  }
});

test("from the cutover, every weekly and monthly mission comes up", () => {
  const mondays = daysFrom("2026-12-07", 520 * 7).filter((_, i) => i % 7 === 0);
  const weekly = tally(mondays.map(weekKey), getWeeklyMissions);
  const months = Array.from({ length: 240 }, (_, i) => {
    const y = 2027 + Math.floor(i / 12);
    return `${y}-${String((i % 12) + 1).padStart(2, "0")}`;
  });
  const monthly = tally(months, getMonthlyMissions);
  // With an even draw over 520 weeks / 240 months, no mission should be rare.
  for (const [id, n] of Array.from(weekly)) assert.ok(n >= 20, `weekly ${id}: ${n}`);
  for (const [id, n] of Array.from(monthly)) assert.ok(n >= 20, `monthly ${id}: ${n}`);
  // The pools' first missions, which the old draw never picked, come up too.
  assert.ok((weekly.get("w-win-10") ?? 0) > 0, "Grinder");
  assert.ok((monthly.get("m-win-40") ?? 0) > 0, "Forty Burger");
  assert.ok((tally(daysFrom(EVEN_DRAW_FROM.day, 365), getMissions).get("sweep") ?? 0) > 0, "Clean Sweep");
});

test("the cutover dates are each period's own format", () => {
  assert.match(EVEN_DRAW_FROM.day, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(EVEN_DRAW_FROM.week, /^\d{4}-W\d{2}-\d{2}$/);
  assert.match(EVEN_DRAW_FROM.month, /^\d{4}-\d{2}$/);
  // The week cutover is a Monday.
  const [y, m, d] = EVEN_DRAW_FROM.week.replace("W", "").split("-").map(Number);
  assert.equal(new Date(Date.UTC(y, m - 1, d)).getUTCDay(), 1);
});

test("a period draws the same three missions every time, after the cutover too", () => {
  for (const day of daysFrom(EVEN_DRAW_FROM.day, 30)) {
    assert.equal(ids(getMissions(day)), ids(getMissions(day)));
    assert.equal(new Set(getMissions(day).map((m) => m.id)).size, 3);
  }
});

// ── Period starts across clock changes ─────────────────────────────────

const iso = (d: Date) => d.toISOString();

test("today starts at midnight Eastern, including on clock-change days", () => {
  assert.equal(iso(dayStartUtc(new Date("2026-12-01T17:00:00.123Z"))), "2026-12-01T05:00:00.000Z");
  assert.equal(iso(dayStartUtc(new Date("2026-07-01T17:00:00Z"))), "2026-07-01T04:00:00.000Z");
  // Spring forward at 2am: midnight was still EST.
  assert.equal(iso(dayStartUtc(new Date("2026-03-08T17:00:00Z"))), "2026-03-08T05:00:00.000Z");
  // Fall back at 2am: midnight was still EDT.
  assert.equal(iso(dayStartUtc(new Date("2026-11-01T17:00:00Z"))), "2026-11-01T04:00:00.000Z");
  // 11:30pm Eastern is still the same Eastern day.
  assert.equal(iso(dayStartUtc(new Date("2026-12-02T04:30:00Z"))), "2026-12-01T05:00:00.000Z");
});

test("the week starts at Monday midnight Eastern, even when a clock change is inside the week", () => {
  assert.equal(iso(weekStartUtc(new Date("2026-03-08T17:00:00Z"))), "2026-03-02T05:00:00.000Z");
  assert.equal(iso(weekStartUtc(new Date("2026-11-01T17:00:00Z"))), "2026-10-26T04:00:00.000Z");
  assert.equal(iso(weekStartUtc(new Date("2026-12-02T17:00:00.123Z"))), "2026-11-30T05:00:00.000Z");
  // Sunday 11:30pm Eastern is still the old week; Monday 12:30am is the new one.
  assert.equal(iso(weekStartUtc(new Date("2026-12-07T04:30:00Z"))), "2026-11-30T05:00:00.000Z");
  assert.equal(iso(weekStartUtc(new Date("2026-12-07T05:30:00Z"))), "2026-12-07T05:00:00.000Z");
});

test("the month starts at midnight Eastern on the 1st, even when a clock change is inside the month", () => {
  assert.equal(iso(monthStartUtc(new Date("2026-11-15T17:00:00Z"))), "2026-11-01T04:00:00.000Z");
  assert.equal(iso(monthStartUtc(new Date("2026-03-15T17:00:00Z"))), "2026-03-01T05:00:00.000Z");
  assert.equal(iso(monthStartUtc(new Date("2027-01-01T04:30:00Z"))), "2026-12-01T05:00:00.000Z");
  assert.equal(iso(monthStartUtc(new Date("2027-01-01T05:30:00Z"))), "2027-01-01T05:00:00.000Z");
});

// ── Weekly day counts use Eastern days ─────────────────────────────────

function played(at: string): GameRecord {
  return { id: at, user_won: true, mode: "cpu", category: "modern-day", played_at: at } as GameRecord;
}

test("the weekly 'play on N days' missions count Eastern days, not UTC days", () => {
  const dedicated = getWeeklyMissionsById("w-daily-3");
  // 9pm Eastern on Mon, Tue, Wed is 01:00-02:00Z the next UTC day: still three Eastern days.
  const evenings = ["2026-12-08T02:00:00Z", "2026-12-09T02:00:00Z", "2026-12-10T02:00:00Z"].map(played);
  assert.equal(checkMissions([dedicated], evenings)[0].completed, true);
  // Two games on one Eastern evening (8pm and 11pm) that straddle UTC midnight are one day.
  const oneEvening = ["2026-12-08T01:00:00Z", "2026-12-08T04:00:00Z", "2026-12-09T17:00:00Z"].map(played);
  assert.equal(checkMissions([dedicated], oneEvening)[0].completed, false);
});

function getWeeklyMissionsById(id: string): Mission {
  for (const day of daysFrom("2026-12-07", 3000).filter((_, i) => i % 7 === 0)) {
    const found = getWeeklyMissions(weekKey(day)).find((m) => m.id === id);
    if (found) return found;
  }
  throw new Error(`no week draws ${id}`);
}

// ── GM titles ──────────────────────────────────────────────────────────

test("a long first line keeps the whole title before the comma, dash or colon", () => {
  const reasoning = "because he built a dynasty through shrewd trades and patience";
  assert.equal(parseGmTitle(`The Architect, ${reasoning}`).parsedTitle, "The Architect");
  assert.equal(parseGmTitle(`The Architect - ${reasoning}`).parsedTitle, "The Architect");
  assert.equal(parseGmTitle(`The Architect: ${reasoning}`).parsedTitle, "The Architect");
  assert.equal(parseGmTitle(`Trade Machine. ${reasoning}`).parsedTitle, "Trade Machine");
});

test("a long first line with no mark after the title gives no title rather than a fragment", () => {
  assert.equal(parseGmTitle("The Architect because he built a dynasty through trades").parsedTitle, null);
});

test("quotes and a trailing period around the title are all removed", () => {
  assert.equal(parseGmTitle('"The Architect."').parsedTitle, "The Architect");
  assert.equal(parseGmTitle("'Trade Machine'").parsedTitle, "Trade Machine");
});

test("empty or blank text gives no title", () => {
  assert.equal(parseGmTitle("").parsedTitle, null);
  assert.equal(parseGmTitle("   \n  ").parsedTitle, null);
});
