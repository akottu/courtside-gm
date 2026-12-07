// How far along a mission is (each mission's progress, checkMissions), from
// every kind of play: drafts saved as games, the daily puzzles and finishes
// in group games (src/domain/progression/missions.ts). Every mission shows
// its progress, and every kind of mode counts toward the ones about playing.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkMissions,
  draftPlay,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  missionProgressLabel,
  modeOf,
  type MissionPlay,
} from "@/domain/progression/missions";
import { dayKeys, drawnMission, monthKeys, savedGame, weekKeys } from "../../helpers/progression";

const daily = (id: string) => drawnMission(getMissions, dayKeys("2026-12-08", 400), id);
const weekly = (id: string) => drawnMission(getWeeklyMissions, weekKeys("2026-12-14", 120), id);
const monthly = (id: string) => drawnMission(getMonthlyMissions, monthKeys(2027, 60), id);

let minute = 0;
/** A play at its own minute of Dec 9, 2026 (so plays sort in the order they're made). */
function play(extra: Partial<MissionPlay> & Pick<MissionPlay, "kind">): MissionPlay {
  minute++;
  return {
    played_at: new Date(Date.UTC(2026, 11, 9, 15, minute)).toISOString(),
    mode: null,
    category: null,
    user_won: null,
    series_result: null,
    user_avg_rating: null,
    cpu_avg_rating: null,
    challenge_week: null,
    ...extra,
  };
}
const puzzle = (mode: string, won: boolean | null = null) => play({ kind: "puzzle", mode, user_won: won });
const group = (mode: string, won: boolean) => play({ kind: "group", mode, category: "modern-day", user_won: won });
const draft = (mode: string, won: boolean) =>
  draftPlay(savedGame({ mode, user_won: won, played_at: play({ kind: "draft" }).played_at }));

// ── Happy ────────────────────────────────────────────────────────────

test("a count mission reports how many of how many: 2 wins of Triple Threat's 3", () => {
  const [r] = checkMissions([daily("win-3")], [draft("cpu", true), draft("cpu", true), draft("cpu", false)]);
  assert.deepEqual([r.progress, r.completed], [{ have: 2, need: 3 }, false]);
  assert.equal(missionProgressLabel(r.progress), "2/3");
});

test("a team-rating mission reports the best team built so far against the target", () => {
  const games = [savedGame({ user_avg_rating: 86.47 }), savedGame({ user_avg_rating: 82 })];
  const [r] = checkMissions([daily("team-90")], games);
  assert.deepEqual(r.progress, { have: 86.4, need: 90, unit: "rating" });
  assert.equal(missionProgressLabel(r.progress), "best 86.4 / 90");
});

test("puzzles and group games count toward playing missions: Active GM's 3 from a draft, a puzzle and a group game", () => {
  const plays = [draft("cpu", false), puzzle("higher-lower"), group("sealed-list", false)];
  assert.equal(daily("play-3").check(plays), true);
});

test("each kind of play counts as its own mode: Mix It Up and Tour Guide count puzzles, groups and runs", () => {
  const plays = [draft("pvp_live", true), puzzle("rescue-job"), group("gauntlet", false), draft("cinderella", true)];
  assert.deepEqual(plays.map(modeOf), ["standard", "rescue-job", "group-gauntlet", "cinderella"]);
  assert.equal(monthly("m-modes-8").progress(plays).have, 4);
});

test("Puzzle Pair needs 2 different daily puzzles; the same puzzle twice is 1", () => {
  const m = daily("puzzles-2");
  assert.equal(m.progress([puzzle("perfect-team"), puzzle("perfect-team")]).have, 1);
  assert.equal(m.check([puzzle("perfect-team"), puzzle("beat-the-number")]), true);
});

test("Off Script counts every play outside Standard: another mode, a puzzle or a group game", () => {
  const m = daily("off-script-3");
  assert.equal(m.check([draft("steal", false), puzzle("higher-lower"), group("tag-team", true)]), true);
  assert.equal(m.progress([draft("cpu", true), draft("pvp_async", true), puzzle("higher-lower")]).have, 1);
});

test("Group Chat counts a group game with others or a Playoff Run against CPUs", () => {
  const m = weekly("w-group-1");
  assert.equal(m.check([group("read-the-room", false)]), true);
  assert.equal(m.check([draft("playoff-run", false)]), true);
  assert.equal(m.check([draft("blacktop", true)]), false);
});

test("Road Warrior counts wins in any solo run (Gauntlet, Cinderella, Survivor), not other modes", () => {
  const m = weekly("w-run-wins-5");
  const plays = [draft("gauntlet", true), draft("cinderella", true), draft("survivor", true), draft("steal", true)];
  assert.equal(m.progress(plays).have, 3);
});

test("Problem Solver counts puzzle wins; a Higher or Lower run has no winner and doesn't count", () => {
  const m = weekly("w-puzzle-wins-3");
  assert.equal(
    m.progress([puzzle("beat-the-number", true), puzzle("higher-lower"), puzzle("rescue-job", false)]).have,
    1,
  );
});

test("Comeback Kid, Hot Streak and the rest never go backwards: more games after one is done keep it done", () => {
  const m = daily("comeback");
  const plays = [draft("cpu", false), draft("cpu", true)];
  assert.equal(m.check(plays), true);
  assert.equal(m.check([...plays, draft("cpu", false), draft("cpu", false)]), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a play with no winner doesn't break a winning run", () => {
  const plays = [draft("cpu", true), draft("cpu", true), puzzle("higher-lower"), draft("cpu", true)];
  assert.equal(daily("win-streak-3").check(plays), true);
});

test("team-rating and pool missions read only plays that have them: a puzzle or group game builds no team", () => {
  assert.deepEqual(daily("team-85").progress([puzzle("perfect-team", true), group("sealed-list", true)]), {
    have: 0,
    need: 85,
    unit: "rating",
  });
  assert.equal(missionProgressLabel({ have: 0, need: 85, unit: "rating" }), "none yet / 85");
});

test("a count never shows past its target: 7 wins of 3 reads 3/3", () => {
  assert.equal(missionProgressLabel({ have: 7, need: 3 }), "3/3");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a games row from before modes (no mode) counts as Standard", () => {
  const old = savedGame({ user_won: true });
  delete (old as { mode?: string }).mode;
  assert.equal(modeOf(draftPlay(old)), "standard");
});
