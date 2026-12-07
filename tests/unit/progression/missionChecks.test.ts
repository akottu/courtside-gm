// Checking a period's missions against the games played in it (checkMissions and each mission's check),
// as the server does before paying mission coins.
import { test } from "node:test";
import assert from "node:assert/strict";
import { THEMES, dailyTheme } from "@/domain/progression/dailyThemes";
import {
  checkMissions,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  type Mission,
} from "@/domain/progression/missions";
import { dayKeys, drawnMission, lostGames, monthKeys, savedGame, weekKeys, wonGames } from "../../helpers/progression";

const DAY_KEYS = dayKeys("2027-01-01", 730);
const WEEK_KEYS = weekKeys("2027-01-04", 300);
const MONTH_KEYS = monthKeys(2027, 240);
const daily = (id: string) => drawnMission(getMissions, DAY_KEYS, id);
const weekly = (id: string) => drawnMission(getWeeklyMissions, WEEK_KEYS, id);
const monthly = (id: string) => drawnMission(getMonthlyMissions, MONTH_KEYS, id);
const at = (iso: string) => savedGame({ played_at: iso });

// ── checkMissions ────────────────────────────────────────────────────

test("checkMissions reports each mission, in the order given, with whether it is complete", () => {
  const result = checkMissions([daily("play-3"), daily("play-5")], wonGames(3));
  assert.deepEqual(
    result.map((r) => [r.mission.id, r.completed]),
    [
      ["play-3", true],
      ["play-5", false],
    ],
  );
});

test("with no games played, no daily, weekly or monthly mission is complete", () => {
  const every = new Map<string, Mission>();
  for (const [draw, keys] of [
    [getMissions, DAY_KEYS],
    [getWeeklyMissions, WEEK_KEYS],
    [getMonthlyMissions, MONTH_KEYS],
  ] as const)
    for (const k of keys) for (const m of draw(k)) every.set(m.id, m);
  assert.ok(every.size > 0);
  for (const r of checkMissions(Array.from(every.values()), [])) assert.equal(r.completed, false, r.mission.id);
});

// ── Daily ────────────────────────────────────────────────────────────

test("Triple Threat is complete with 3 wins and not with 2 wins and a loss", () => {
  const m = daily("win-3");
  assert.equal(m.check(wonGames(3)), true);
  assert.equal(m.check([...wonGames(2), ...lostGames(1)]), false);
});

test("Perfect Day, in its last days, counts 3 wins in a row: a loss before or after them doesn't undo it", () => {
  const m = drawnMission(getMissions, dayKeys("2026-11-20", 18), "perfect-day");
  const t = (h: number) => `2026-12-01T${String(h).padStart(2, "0")}:00:00Z`;
  const lost = (h: number) => savedGame({ played_at: t(h), user_won: false });
  const win = (h: number) => savedGame({ played_at: t(h) });
  assert.equal(m.check([lost(10), win(11), win(12), win(13), lost(14)]), true);
  assert.equal(m.check([win(11), lost(12), win(13), win(14)]), false);
});

test("Perfect Day and Elite Record, which rewarded stopping, are never drawn after Dec 7", () => {
  for (const d of dayKeys("2026-12-08", 400)) assert.ok(!getMissions(d).some((m) => m.id === "perfect-day"), d);
  for (const w of weekKeys("2026-12-14", 120))
    assert.ok(!getWeeklyMissions(w).some((m) => m.id === "w-win-rate-70"), w);
});

test("Hot Streak counts 3 wins in a row in played order, not list order", () => {
  const m = daily("win-streak-3");
  const t = (h: number) => `2026-12-01T${String(h).padStart(2, "0")}:00:00Z`;
  const lost = (h: number) => savedGame({ played_at: t(h), user_won: false });
  // Played W W W L, listed W L W W: a streak.
  assert.equal(m.check([at(t(15)), lost(17), at(t(14)), at(t(16))]), true);
  // Played W L W W, listed W W W L: no streak.
  assert.equal(m.check([at(t(14)), at(t(16)), at(t(17)), lost(15)]), false);
});

test("Comeback Kid needs a win right after a loss, at any point in the day, in played order", () => {
  const m = daily("comeback");
  const t = (h: number) => `2026-12-01T${String(h).padStart(2, "0")}:00:00Z`;
  const lost = (h: number) => savedGame({ played_at: t(h), user_won: false });
  const win = (h: number) => savedGame({ played_at: t(h) });
  assert.equal(m.check([win(15), lost(14), win(13)]), true, "won first, then lost, then won");
  assert.equal(m.check([lost(16), win(14), win(15)]), false, "the loss came last");
  assert.equal(m.check([lost(14)]), false);
});
test("Underdog Win needs a win with a team rated under 75 (75 itself does not count)", () => {
  const m = daily("underdog");
  assert.equal(m.check(wonGames(1, { user_avg_rating: 74.9 })), true);
  assert.equal(m.check(wonGames(1, { user_avg_rating: 75 })), false);
  assert.equal(m.check(lostGames(1, { user_avg_rating: 70 })), false);
});

test("Stacked Roster counts an 85+ team even in a loss; 84.9 does not count", () => {
  const m = daily("team-85");
  assert.equal(m.check(lostGames(1, { user_avg_rating: 85 })), true);
  assert.equal(m.check(wonGames(1, { user_avg_rating: 84.9 })), false);
});

test("Giant Slayer needs a win against a strictly higher-rated CPU team", () => {
  const m = daily("beat-better");
  assert.equal(m.check(wonGames(1, { user_avg_rating: 80, cpu_avg_rating: 80.1 })), true);
  assert.equal(m.check(wonGames(1, { user_avg_rating: 80, cpu_avg_rating: 80 })), false);
});

test("Bracket Buster needs a win against a team rated 5 or more higher", () => {
  const m = daily("upset-5");
  assert.equal(m.check(wonGames(1, { user_avg_rating: 80, cpu_avg_rating: 85 })), true);
  assert.equal(m.check(wonGames(1, { user_avg_rating: 80, cpu_avg_rating: 84.9 })), false);
});

test("Gentleman's Sweep needs a won 4-1 series", () => {
  const m = daily("gentleman-sweep");
  assert.equal(m.check(wonGames(1, { series_result: "4-1" })), true);
  assert.equal(m.check(wonGames(1, { series_result: "4-0" })), false);
  assert.equal(m.check(lostGames(1, { series_result: "4-1" })), false);
});

test("Social Butterfly needs 2 online games, live or async, won or lost", () => {
  const m = daily("pvp-play");
  assert.equal(m.check([savedGame({ mode: "pvp_async", user_won: false }), savedGame({ mode: "pvp_live" })]), true);
  assert.equal(m.check([savedGame({ mode: "pvp_async" }), savedGame({ mode: "cpu" })]), false);
});

test("Plot Twist counts a win in an alternative mode, not a CPU or online game", () => {
  const m = daily("mode-win");
  assert.equal(m.check(wonGames(1, { mode: "blacktop" })), true);
  assert.equal(m.check(wonGames(1, { mode: "downhill" })), true);
  assert.equal(m.check([...wonGames(1, { mode: "cpu" }), ...wonGames(1, { mode: "pvp_live" })]), false);
  assert.equal(m.check(lostGames(1, { mode: "gauntlet" })), false);
});

test("Mix It Up needs 2 modes, and counts CPU and online games as the same mode", () => {
  const m = daily("modes-2");
  assert.equal(m.check([savedGame({ mode: "cpu" }), savedGame({ mode: "mystery" })]), true);
  assert.equal(m.check([savedGame({ mode: "cpu" }), savedGame({ mode: "pvp_async" }), savedGame()]), false);
});

test("Pool Hopper needs 3 different pools", () => {
  const m = daily("diff-pools");
  assert.equal(m.check(["a", "b", "c"].map((category) => savedGame({ category }))), true);
  assert.equal(m.check(["a", "b", "b"].map((category) => savedGame({ category }))), false);
});

test("Daily Double needs a win in that day's Daily Draft pool, outside the weekly challenge", () => {
  const m = daily("daily-win");
  const playedAt = "2026-12-01T17:00:00Z";
  const theme = dailyTheme(new Date(playedAt)).theme.id;
  const otherPool = THEMES.find((t) => t.id !== theme)!.id;
  assert.equal(m.check([savedGame({ played_at: playedAt, category: theme })]), true);
  assert.equal(m.check([savedGame({ played_at: playedAt, category: theme, user_won: false })]), false);
  assert.equal(m.check([savedGame({ played_at: playedAt, category: theme, challenge_week: "2026-W48" })]), false);
  assert.equal(m.check([savedGame({ played_at: playedAt, category: otherPool })]), false);
});

// ── Weekly ───────────────────────────────────────────────────────────

test("Elite Record, in its last weeks, needs at least 10 games and a 70% win rate", () => {
  const m = drawnMission(getWeeklyMissions, weekKeys("2026-09-07", 13), "w-win-rate-70");
  assert.equal(m.check([...wonGames(7), ...lostGames(3)]), true);
  assert.equal(m.check([...wonGames(6), ...lostGames(4)]), false);
  assert.equal(m.check(wonGames(9)), false);
});

test("Franchise Mode needs 15 wins this week; 14 wins and 5 losses is not enough", () => {
  const m = weekly("w-win-15");
  assert.equal(m.check(wonGames(15)), true);
  assert.equal(m.check([...wonGames(14), ...lostGames(5)]), false);
});

test("Dedicated needs games on 3 different days", () => {
  const m = weekly("w-daily-3");
  const noon = (d: string) => at(`${d}T17:00:00Z`);
  assert.equal(m.check([noon("2026-12-01"), noon("2026-12-02"), noon("2026-12-03")]), true);
  assert.equal(m.check([noon("2026-12-01"), noon("2026-12-02"), noon("2026-12-02")]), false);
});

test("Dedicated counts a 9pm Eastern game (after midnight UTC) on its Eastern day: Mon night, Tue and Wed are three days", () => {
  const m = weekly("w-daily-3");
  const games = ["2026-12-08T02:00:00Z", "2026-12-08T17:00:00Z", "2026-12-09T17:00:00Z"].map(at);
  assert.equal(checkMissions([m], games)[0].completed, true);
});

test("Dedicated counts 6pm and 11pm on one Eastern evening, either side of UTC midnight, as one day", () => {
  const m = weekly("w-daily-3");
  const games = ["2026-12-07T23:00:00Z", "2026-12-08T04:00:00Z", "2026-12-09T17:00:00Z"].map(at);
  assert.equal(checkMissions([m], games)[0].completed, false);
});

test("Hall of Famer needs wins in 3 different team legends pools", () => {
  const m = weekly("w-legends");
  const wins = ["lakers-legends", "celtics-legends", "bulls-legends"].map((category) => savedGame({ category }));
  assert.equal(m.check(wins), true);
  assert.equal(m.check([...wins.slice(0, 2), savedGame({ category: "lakers-legends" })]), false);
});

test("Daily Regular needs Daily Draft wins on 3 different Eastern days", () => {
  const m = weekly("w-daily-win-3");
  const dailyWin = (iso: string) => savedGame({ played_at: iso, category: dailyTheme(new Date(iso)).theme.id });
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

// ── Monthly ──────────────────────────────────────────────────────────

test("Regular Season counts Eastern days: 20 days completes it, 19 does not", () => {
  const m = monthly("m-days-20");
  const noon = dayKeys("2026-12-01", 20).map((d) => at(`${d}T17:00:00Z`));
  assert.equal(m.check(noon), true);
  // Move day 20's game to 9pm Eastern on day 19 (02:00 UTC on day 20).
  assert.equal(m.check([...noon.slice(0, 19), at("2026-12-20T02:00:00Z")]), false);
});

test("Every Challenge needs 4 different weekly challenges; repeats and non-challenge games don't count", () => {
  const m = monthly("m-challenge-weeks-4");
  const run = (w: string | null) => savedGame({ challenge_week: w });
  assert.equal(m.check(["2026-W49", "2026-W50", "2026-W51", "2026-W52"].map(run)), true);
  assert.equal(m.check(["2026-W49", "2026-W50", "2026-W51", "2026-W51", null].map(run)), false);
});

test("Online Contender needs 15 online wins; CPU wins don't count", () => {
  const m = monthly("m-pvp-wins-15");
  assert.equal(m.check(wonGames(15, { mode: "pvp_live" })), true);
  assert.equal(m.check([...wonGames(14, { mode: "pvp_async" }), ...wonGames(5, { mode: "cpu" })]), false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an old row with no mode counts as a Standard game: not online, not an alternative mode", () => {
  const noMode = () => savedGame({ mode: undefined });
  assert.equal(daily("mode-win").check([noMode()]), false);
  assert.equal(daily("pvp-play").check([noMode(), noMode()]), false);
  assert.equal(daily("modes-2").check([noMode(), savedGame({ mode: "cpu" })]), false);
  assert.equal(daily("modes-2").check([noMode(), savedGame({ mode: "blacktop" })]), true);
});
// Other malformed input doesn't apply: games come from the server's own query of saved rows
// (MISSION_COLUMNS), never from a request; "no games" is covered above.
