// Where each mission is done (src/domain/progression/missionGoals.ts): the pools a pool mission counts in, named
// (POOL_GROUPS), and where a tap on a mission goes for this player (missionRoute): a CPU game in one of those
// pools that's open, a mode, today's Daily Draft; or, with none of what it needs unlocked, why and where to unlock.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inPoolGroup,
  missionGoal,
  missionRoute,
  POOL_GROUPS,
  poolGroupNames,
  type MissionContext,
} from "@/domain/progression/missionGoals";
import { getMissions } from "@/domain/progression/missions";
import { dayKeys, drawnMission, savedGame } from "../../helpers/progression";

const daily = (id: string) => drawnMission(getMissions, dayKeys("2027-01-01", 730), id);

const everything: MissionContext = {
  poolOpen: () => true,
  modeOpen: () => true,
  dailyDate: "2026-12-15",
  challengeWeek: "2026-W12-14",
};
const only = (pools: string[], modes: string[] = []): MissionContext => ({
  ...everything,
  poolOpen: (id) => pools.includes(id),
  modeOpen: (id) => modes.includes(id),
});

// ── Happy ───────────────────────────────────────────────────────────

test("Legend Status opens a CPU game in the first Legends pool you have open", () => {
  const goal = missionGoal("legends-win");
  assert.deepEqual(goal, { kind: "pools", group: "legends" });
  assert.deepEqual(missionRoute(goal, everything), { href: "/draft?category=legends", blocked: null });
  assert.deepEqual(missionRoute(goal, only(["champions"])), { href: "/draft?category=champions", blocked: null });
});

test("the Legends pools are the Legends mix and the six pools it's made of", () => {
  assert.deepEqual(POOL_GROUPS.legends.pools, [
    "legends",
    "hall-of-fame",
    "all-stars",
    "champions",
    "nba-75",
    "international",
    "retired-jerseys",
  ]);
});

test("each kind of mission goes where it's done: online, today's Daily Draft, the week's challenge, a mode", () => {
  assert.equal(missionRoute(missionGoal("pvp-win"), everything).href, "/play/online");
  assert.equal(missionRoute(missionGoal("daily-win"), everything).href, "/draft?daily=2026-12-15");
  assert.equal(missionRoute(missionGoal("challenge-try"), everything).href, "/draft?challenge=2026-W12-14");
  assert.equal(missionRoute(missionGoal("w-gauntlet-5"), everything).href, "/gauntlet");
  assert.equal(missionRoute(missionGoal("mode-win"), everything).href, "/play/cpu");
  assert.equal(missionRoute(missionGoal("sweep"), everything).href, "/draft?category=random");
});

test("a win in the Legends mix counts for Legend Status; one in All-Stars doesn't count as a decade pool", () => {
  const legendStatus = daily("legends-win");
  assert.equal(legendStatus.check([savedGame({ category: "legends" })]), true);
  assert.equal(legendStatus.check([savedGame({ category: "international" })]), true);
  const timeTraveler = daily("decade-win");
  assert.equal(timeTraveler.check([savedGame({ category: "1990s-stars" })]), true);
  assert.equal(timeTraveler.check([savedGame({ category: "all-stars" })]), false);
});

test("a pool mission's description names its pools", () => {
  assert.equal(
    daily("legends-win").description,
    "Win in a Legends pool: Legends, Hall of Famers, All-Stars, Champions…",
  );
});

// ── Sad ─────────────────────────────────────────────────────────────

test("with none of its pools unlocked, a pool mission says so and points to the pools page", () => {
  const route = missionRoute(missionGoal("analyst-win"), only(["modern-day"]));
  assert.deepEqual(route, {
    href: null,
    blocked: "You haven't unlocked an analyst's list yet.",
    unlockHref: "/pools",
  });
});

test("with no alternative mode unlocked, a mode mission says so", () => {
  const route = missionRoute(missionGoal("mode-win"), only(["modern-day"], ["standard"]));
  assert.equal(route.href, null);
  assert.equal(route.blocked, "You haven't unlocked a mode for this yet.");
});

test("All-Stars isn't a decade pool, and Fictional Legends isn't a team's", () => {
  assert.equal(inPoolGroup("decades", "all-stars"), false);
  assert.equal(inPoolGroup("decades", "1990s-stars"), true);
  assert.equal(inPoolGroup("teamLegends", "fictional-legends"), false);
  assert.equal(inPoolGroup("teamLegends", "lakers-legends"), true);
  assert.equal(POOL_GROUPS.decades.pools.length, 7);
  assert.equal(POOL_GROUPS.teamLegends.pools.length, 30);
});

// ── Invalid input ───────────────────────────────────────────────────

test("an unknown mission id is a CPU game, open to everyone", () => {
  assert.deepEqual(missionRoute(missionGoal("no-such-mission"), only([])), {
    href: "/draft?category=random",
    blocked: null,
  });
});

test("a group's pool names: all of a short group, the first few of a long one and then …", () => {
  assert.equal(poolGroupNames("modern"), "Modern Day");
  assert.equal(poolGroupNames("teamLegends", 2), "Lakers Legends, Celtics Legends…");
  assert.equal(poolGroupNames("legends", 0), "…");
});
