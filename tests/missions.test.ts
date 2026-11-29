import { test, mock } from "node:test";
import assert from "node:assert/strict";
import type { GameRecord } from "@/domain/gameRecord";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import {
  checkMissions,
  currentDay,
  currentMonth,
  currentWeek,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  monthStartUtc,
  weekStartUtc,
  type Mission,
} from "@/domain/progression/missions";

// ---------- helpers ----------

/** Run `fn` with the clock frozen at `iso`. The clock functions read `new Date()` themselves. */
function at<T>(iso: string, fn: () => T): T {
  mock.timers.enable({ apis: ["Date"], now: new Date(iso) });
  try {
    return fn();
  } finally {
    mock.timers.reset();
  }
}

let nextId = 0;
function game(extra: Partial<GameRecord> = {}): GameRecord {
  nextId++;
  return {
    id: `g${nextId}`,
    user_id: "u",
    category: "hall-of-fame",
    user_roster: [],
    cpu_roster: [],
    user_avg_rating: 80,
    cpu_avg_rating: 80,
    series_result: "4-2",
    user_won: true,
    draft_history: [],
    series_log: [],
    recap_text: null,
    recap_source: null,
    challenge_week: null,
    mode: "cpu",
    // Noon Eastern, so the UTC and Eastern calendar days agree.
    played_at: `2026-12-01T17:00:${String(nextId % 60).padStart(2, "0")}Z`,
    ...extra,
  } as GameRecord;
}

const won = (n: number, extra: Partial<GameRecord> = {}) => Array.from({ length: n }, () => game({ ...extra }));
const lost = (n: number, extra: Partial<GameRecord> = {}) =>
  Array.from({ length: n }, () => game({ user_won: false, ...extra }));

const pad = (n: number) => String(n).padStart(2, "0");
function days(fromIso: string, count: number): string[] {
  const start = Date.parse(`${fromIso}T12:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}
/** Week keys ("2026-W11-30") for `count` Mondays from a Monday. */
function weeks(fromMonday: string, count: number): string[] {
  return days(fromMonday, count * 7)
    .filter((_, i) => i % 7 === 0)
    .map((d) => `${d.slice(0, 4)}-W${d.slice(5, 7)}-${d.slice(8, 10)}`);
}
function months(fromYear: number, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `${fromYear + Math.floor(i / 12)}-${pad((i % 12) + 1)}`);
}

/** Find a mission by id by looking through the periods that draw it. */
function find(draw: (key: string) => Mission[], keys: string[], id: string): Mission {
  for (const k of keys) {
    const m = draw(k).find((x) => x.id === id);
    if (m) return m;
  }
  throw new Error(`mission ${id} not drawn in any period searched`);
}
const DAY_KEYS = days("2027-01-01", 730);
const WEEK_KEYS = weeks("2027-01-04", 300);
const MONTH_KEYS = months(2027, 240);
const daily = (id: string) => find(getMissions, DAY_KEYS, id);
const weekly = (id: string) => find(getWeeklyMissions, WEEK_KEYS, id);
const monthly = (id: string) => find(getMonthlyMissions, MONTH_KEYS, id);

// ---------- "today" is Eastern time ----------

test("currentDay is the Eastern calendar day, not the UTC one", () => {
  assert.equal(
    at("2026-11-29T04:30:00Z", () => currentDay()),
    "2026-11-28",
  );
  assert.equal(
    at("2026-11-29T05:30:00Z", () => currentDay()),
    "2026-11-29",
  );
});

test("currentDay follows the clock change in March (EST to EDT)", () => {
  // Before the change, midnight Eastern is 05:00 UTC.
  assert.equal(
    at("2026-03-08T04:30:00Z", () => currentDay()),
    "2026-03-07",
  );
  assert.equal(
    at("2026-03-08T05:30:00Z", () => currentDay()),
    "2026-03-08",
  );
  // After it, midnight Eastern is 04:00 UTC.
  assert.equal(
    at("2026-03-09T03:30:00Z", () => currentDay()),
    "2026-03-08",
  );
  assert.equal(
    at("2026-03-09T04:30:00Z", () => currentDay()),
    "2026-03-09",
  );
});

test("currentDay follows the clock change in November (EDT to EST)", () => {
  assert.equal(
    at("2026-11-01T03:30:00Z", () => currentDay()),
    "2026-10-31",
  );
  assert.equal(
    at("2026-11-01T04:30:00Z", () => currentDay()),
    "2026-11-01",
  );
  assert.equal(
    at("2026-11-02T04:30:00Z", () => currentDay()),
    "2026-11-01",
  );
  assert.equal(
    at("2026-11-02T05:30:00Z", () => currentDay()),
    "2026-11-02",
  );
});

test("currentWeek is keyed by the Eastern Monday, and Sunday night still belongs to the old week", () => {
  // Sat Nov 28 evening Eastern.
  assert.equal(
    at("2026-11-29T04:30:00Z", () => currentWeek()),
    "2026-W11-23",
  );
  // Sun Nov 29, 23:30 Eastern.
  assert.equal(
    at("2026-11-30T04:30:00Z", () => currentWeek()),
    "2026-W11-23",
  );
  // Mon Nov 30, 00:30 Eastern.
  assert.equal(
    at("2026-11-30T05:30:00Z", () => currentWeek()),
    "2026-W11-30",
  );
});

test("currentWeek across a year boundary uses the Monday's own year", () => {
  // Fri Jan 1 2027: the week began Mon Dec 28 2026.
  assert.equal(
    at("2027-01-01T17:00:00Z", () => currentWeek()),
    "2026-W12-28",
  );
  // Sun Jan 3, 23:30 Eastern.
  assert.equal(
    at("2027-01-04T04:30:00Z", () => currentWeek()),
    "2026-W12-28",
  );
  // Mon Jan 4, 00:30 Eastern.
  assert.equal(
    at("2027-01-04T05:30:00Z", () => currentWeek()),
    "2027-W01-04",
  );
});

test("currentWeek on the Sundays of both clock changes is still the week that began on Monday", () => {
  assert.equal(
    at("2026-03-08T17:00:00Z", () => currentWeek()),
    "2026-W03-02",
  );
  assert.equal(
    at("2026-11-01T17:00:00Z", () => currentWeek()),
    "2026-W10-26",
  );
});

test("currentMonth turns over at midnight Eastern, including at the new year", () => {
  assert.equal(
    at("2026-12-01T04:30:00Z", () => currentMonth()),
    "2026-11",
  );
  assert.equal(
    at("2026-12-01T05:30:00Z", () => currentMonth()),
    "2026-12",
  );
  assert.equal(
    at("2027-01-01T04:59:00Z", () => currentMonth()),
    "2026-12",
  );
  assert.equal(
    at("2027-01-01T05:00:00Z", () => currentMonth()),
    "2027-01",
  );
});

test("weekStartUtc is Monday midnight Eastern as a UTC instant", () => {
  // Wed Dec 2 2026 (EST): Monday Nov 30 00:00 EST = 05:00Z.
  assert.equal(at("2026-12-02T17:00:00Z", () => weekStartUtc()).toISOString(), "2026-11-30T05:00:00.000Z");
  // Summer (EDT): Monday Jul 13 00:00 EDT = 04:00Z.
  assert.equal(at("2026-07-15T17:00:00Z", () => weekStartUtc()).toISOString(), "2026-07-13T04:00:00.000Z");
});

test("weekStartUtc late Sunday night Eastern is still last Monday; just after midnight it is today", () => {
  assert.equal(at("2026-12-07T04:30:00Z", () => weekStartUtc()).toISOString(), "2026-11-30T05:00:00.000Z");
  assert.equal(at("2026-12-07T05:30:00Z", () => weekStartUtc()).toISOString(), "2026-12-07T05:00:00.000Z");
  // Across the new year.
  assert.equal(at("2027-01-01T17:00:00Z", () => weekStartUtc()).toISOString(), "2026-12-28T05:00:00.000Z");
});

test("monthStartUtc is midnight Eastern on the 1st, as a UTC instant", () => {
  assert.equal(at("2026-12-15T17:00:00Z", () => monthStartUtc()).toISOString(), "2026-12-01T05:00:00.000Z");
  assert.equal(at("2026-07-20T17:00:00Z", () => monthStartUtc()).toISOString(), "2026-07-01T04:00:00.000Z");
});

test("monthStartUtc at the new year: Dec 31 evening Eastern is December, Jan 1 just after midnight is January", () => {
  assert.equal(at("2027-01-01T04:30:00Z", () => monthStartUtc()).toISOString(), "2026-12-01T05:00:00.000Z");
  assert.equal(at("2027-01-01T05:30:00Z", () => monthStartUtc()).toISOString(), "2027-01-01T05:00:00.000Z");
});

// ---------- mission selection ----------

const ids = (ms: Mission[]) => ms.map((m) => m.id);

for (const [label, draw, keys] of [
  ["daily", getMissions, days("2026-06-01", 400)],
  ["weekly", getWeeklyMissions, weeks("2026-06-01", 120)],
  ["monthly", getMonthlyMissions, months(2026, 60)],
] as const) {
  test(`${label}: every period gets exactly 3 different missions`, () => {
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

  test(`${label}: the same period always draws the same missions in the same order`, () => {
    for (const k of keys) assert.deepEqual(ids(draw(k)), ids(draw(k)), k);
  });

  test(`${label}: different periods do not all draw the same missions`, () => {
    const sets = new Set(keys.map((k) => ids(draw(k)).join(",")));
    assert.ok(sets.size > 1);
  });

  test(`${label}: a mission is never drawn before its "since" period`, () => {
    for (const k of keys) {
      for (const m of draw(k)) assert.ok(!m.since || m.since <= k, `${m.id} drawn in ${k}, since ${m.since}`);
    }
  });
}

test("daily: missions added on 2026-11-27 do get drawn from that day on", () => {
  const later = days("2026-11-27", 200);
  assert.ok(later.some((d) => getMissions(d).some((m) => m.since)));
});

test("weekly: missions added for the week of Nov 30 get drawn after it, including in 2027 weeks", () => {
  assert.ok(weeks("2026-11-30", 60).some((w) => getWeeklyMissions(w).some((m) => m.since)));
  assert.ok(weeks("2027-01-04", 60).some((w) => getWeeklyMissions(w).some((m) => m.since)));
});

test("checkMissions reports each mission in order with whether it is complete", () => {
  const missions = [daily("play-3"), daily("play-5")];
  const result = checkMissions(missions, won(3));
  assert.deepEqual(
    result.map((r) => [r.mission.id, r.completed]),
    [
      ["play-3", true],
      ["play-5", false],
    ],
  );
});

// ---------- daily mission checks ----------

test("Triple Threat needs 3 wins; 2 wins and a loss is not enough", () => {
  const m = daily("win-3");
  assert.equal(m.check(won(3)), true);
  assert.equal(m.check([...won(2), ...lost(1)]), false);
});

test("Perfect Day needs at least 3 games, all won", () => {
  const m = daily("perfect-day");
  assert.equal(m.check(won(3)), true);
  assert.equal(m.check(won(2)), false);
  assert.equal(m.check([...won(4), ...lost(1)]), false);
});

test("Hot Streak counts wins in played order, not list order", () => {
  const m = daily("win-streak-3");
  const t = (h: number) => `2026-12-01T${pad(h)}:00:00Z`;
  const inOrder = [
    game({ played_at: t(14) }),
    game({ played_at: t(15) }),
    game({ played_at: t(16) }),
    game({ played_at: t(17), user_won: false }),
  ];
  assert.equal(m.check([...inOrder].reverse()), true);
  const broken = [
    game({ played_at: t(14) }),
    game({ played_at: t(15), user_won: false }),
    game({ played_at: t(16) }),
    game({ played_at: t(17) }),
  ];
  assert.equal(m.check([...broken].reverse()), false);
});

test("Comeback Kid needs a loss first and a win later", () => {
  const m = daily("comeback");
  const first = game({ played_at: "2026-12-01T14:00:00Z", user_won: false });
  const second = game({ played_at: "2026-12-01T15:00:00Z" });
  assert.equal(m.check([second, first]), true);
  const winFirst = game({ played_at: "2026-12-01T14:00:00Z" });
  const lossLater = game({ played_at: "2026-12-01T15:00:00Z", user_won: false });
  assert.equal(m.check([lossLater, winFirst]), false);
  assert.equal(m.check([first]), false);
});

test("Underdog Win needs a winning team rated under 75 (75 itself does not count)", () => {
  const m = daily("underdog");
  assert.equal(m.check(won(1, { user_avg_rating: 74.9 })), true);
  assert.equal(m.check(won(1, { user_avg_rating: 75 })), false);
  assert.equal(m.check(lost(1, { user_avg_rating: 70 })), false);
});

test("Stacked Roster counts an 85+ team even in a loss; 84.9 does not", () => {
  const m = daily("team-85");
  assert.equal(m.check(lost(1, { user_avg_rating: 85 })), true);
  assert.equal(m.check(won(1, { user_avg_rating: 84.9 })), false);
});

test("Giant Slayer needs a win against a strictly higher-rated CPU team", () => {
  const m = daily("beat-better");
  assert.equal(m.check(won(1, { user_avg_rating: 80, cpu_avg_rating: 80.1 })), true);
  assert.equal(m.check(won(1, { user_avg_rating: 80, cpu_avg_rating: 80 })), false);
});

test("Bracket Buster needs a win against a team rated 5 or more higher", () => {
  const m = daily("upset-5");
  assert.equal(m.check(won(1, { user_avg_rating: 80, cpu_avg_rating: 85 })), true);
  assert.equal(m.check(won(1, { user_avg_rating: 80, cpu_avg_rating: 84.9 })), false);
});

test("Gentleman's Sweep needs a won 4-1 series", () => {
  const m = daily("gentleman-sweep");
  assert.equal(m.check(won(1, { series_result: "4-1" })), true);
  assert.equal(m.check(won(1, { series_result: "4-0" })), false);
  assert.equal(m.check(lost(1, { series_result: "4-1" })), false);
});

test("Social Butterfly needs 2 online games, live or async, won or lost", () => {
  const m = daily("pvp-play");
  assert.equal(m.check([game({ mode: "pvp_async", user_won: false }), game({ mode: "pvp_live" })]), true);
  assert.equal(m.check([game({ mode: "pvp_async" }), game({ mode: "cpu" })]), false);
});

test("Plot Twist counts a win in an alternative mode, not a CPU or online game", () => {
  const m = daily("mode-win");
  assert.equal(m.check(won(1, { mode: "blacktop" })), true);
  assert.equal(m.check(won(1, { mode: "downhill" })), true);
  assert.equal(m.check([...won(1, { mode: "cpu" }), ...won(1, { mode: "pvp_live" })]), false);
  assert.equal(m.check(lost(1, { mode: "gauntlet" })), false);
});

test("Mix It Up treats CPU and online games as the same mode", () => {
  const m = daily("modes-2");
  assert.equal(m.check([game({ mode: "cpu" }), game({ mode: "mystery" })]), true);
  assert.equal(m.check([game({ mode: "cpu" }), game({ mode: "pvp_async" }), game({})]), false);
});

test("Pool Hopper needs 3 different pools", () => {
  const m = daily("diff-pools");
  assert.equal(m.check(["a", "b", "c"].map((category) => game({ category }))), true);
  assert.equal(m.check(["a", "b", "b"].map((category) => game({ category }))), false);
});

test("Daily Double needs a win in that day's Daily Draft pool, outside the weekly challenge", () => {
  const m = daily("daily-win");
  const playedAt = "2026-12-01T17:00:00Z";
  const theme = dailyTheme(new Date(playedAt)).theme.id;
  const tomorrows = dailyTheme(new Date("2026-12-02T17:00:00Z")).theme.id;
  assert.equal(m.check([game({ played_at: playedAt, category: theme })]), true);
  assert.equal(m.check([game({ played_at: playedAt, category: theme, user_won: false })]), false);
  assert.equal(m.check([game({ played_at: playedAt, category: theme, challenge_week: "2026-W48" })]), false);
  if (tomorrows !== theme) assert.equal(m.check([game({ played_at: playedAt, category: tomorrows })]), false);
});

// ---------- weekly mission checks ----------

test("Elite Record needs at least 10 games and a 70% win rate", () => {
  const m = weekly("w-win-rate-70");
  assert.equal(m.check([...won(7), ...lost(3)]), true);
  assert.equal(m.check([...won(6), ...lost(4)]), false);
  assert.equal(m.check(won(9)), false);
});

test("Franchise Mode needs 15 wins this week", () => {
  const m = weekly("w-win-15");
  assert.equal(m.check(won(15)), true);
  assert.equal(m.check([...won(14), ...lost(5)]), false);
});

test("Dedicated needs games on 3 different days", () => {
  const m = weekly("w-daily-3");
  const on = (d: string) => game({ played_at: `${d}T17:00:00Z` });
  assert.equal(m.check([on("2026-12-01"), on("2026-12-02"), on("2026-12-03")]), true);
  assert.equal(m.check([on("2026-12-01"), on("2026-12-02"), on("2026-12-02")]), false);
});

test("Hall of Famer needs wins in 3 different team legends pools", () => {
  const m = weekly("w-legends");
  const wins = ["lakers-legends", "celtics-legends", "bulls-legends"].map((category) => game({ category }));
  assert.equal(m.check(wins), true);
  assert.equal(m.check([...wins.slice(0, 2), game({ category: "lakers-legends" })]), false);
});

test("Daily Regular needs Daily Draft wins on 3 different Eastern days", () => {
  const m = weekly("w-daily-win-3");
  const dailyWin = (iso: string) => game({ played_at: iso, category: dailyTheme(new Date(iso)).theme.id });
  assert.equal(
    m.check([dailyWin("2026-12-01T17:00:00Z"), dailyWin("2026-12-02T17:00:00Z"), dailyWin("2026-12-03T17:00:00Z")]),
    true,
  );
  // 02:00Z on Dec 2 is still Dec 1 in New York: only 2 days.
  assert.equal(
    m.check([dailyWin("2026-12-01T17:00:00Z"), dailyWin("2026-12-02T02:00:00Z"), dailyWin("2026-12-03T17:00:00Z")]),
    false,
  );
});

// ---------- monthly mission checks ----------

test("Regular Season counts Eastern days: 20 days completes it, 19 does not", () => {
  const m = monthly("m-days-20");
  const noon = days("2026-12-01", 20).map((d) => game({ played_at: `${d}T17:00:00Z` }));
  assert.equal(m.check(noon), true);
  // Move day 20's game to 21:00 Eastern on day 19 (02:00 UTC on day 20).
  const late = [...noon.slice(0, 19), game({ played_at: "2026-12-20T02:00:00Z" })];
  assert.equal(m.check(late), false);
});

test("Every Challenge needs 4 different weekly challenges", () => {
  const m = monthly("m-challenge-weeks-4");
  const run = (w: string | null) => game({ challenge_week: w });
  assert.equal(m.check(["2026-W49", "2026-W50", "2026-W51", "2026-W52"].map(run)), true);
  assert.equal(m.check(["2026-W49", "2026-W50", "2026-W51", "2026-W51", null].map(run)), false);
});

test("Online Contender needs 15 online wins", () => {
  const m = monthly("m-pvp-wins-15");
  assert.equal(m.check(won(15, { mode: "pvp_live" })), true);
  assert.equal(m.check([...won(14, { mode: "pvp_async" }), ...won(5, { mode: "cpu" })]), false);
});
