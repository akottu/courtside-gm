// Replaying a GM's finished series to find which achievements they've unlocked and when
// (evaluateAchievements), as the achievements page and the server's reward step do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATAR_PLAYERS } from "@/domain/players/jerseyAvatar";
import { evaluateAchievements } from "@/domain/progression/achievements";
import type { GameRecord, SavedRosterSlot } from "@/domain/gameRecord";
import { PLAYERS, seriesEvent } from "../../helpers/progression";

const LEGEND = AVATAR_PLAYERS[0];
/** A roster with LEGEND and four other real players. */
const ROSTER = [
  LEGEND.id,
  ...PLAYERS.filter((p) => p.id !== LEGEND.id)
    .slice(0, 4)
    .map((p) => p.id),
];

const SWEEP: [number, number][] = [
  [110, 100],
  [120, 95],
  [101, 100],
  [130, 99],
];
const SWEPT: [number, number][] = [
  [90, 100],
  [95, 100],
  [99, 100],
  [80, 100],
];
const FROM_0_2: [number, number][] = [
  [90, 100],
  [95, 100],
  [110, 100],
  [111, 100],
  [112, 100],
  [113, 100],
];
const day = (d: number) => `2026-11-${String(d).padStart(2, "0")}T00:00:00Z`;

// ── Happy ────────────────────────────────────────────────────────────

test("a first series won 4-0 unlocks played-1, won-1 and sweep at that series' time", () => {
  const sweep = seriesEvent(day(1), ROSTER, SWEEP);
  const u = evaluateAchievements([sweep]);
  for (const id of ["played-1", "won-1", "sweep"]) assert.equal(u.get(id), sweep.at, id);
});

test("winning a game by one point unlocks By a Hair", () => {
  // Game 3 of SWEEP is 101-100.
  const sweep = seriesEvent(day(1), ROSTER, SWEEP);
  assert.equal(evaluateAchievements([sweep]).get("by-one"), sweep.at);
});

test("winning a series with a legend on the roster unlocks his legend achievement", () => {
  const sweep = seriesEvent(day(1), ROSTER, SWEEP);
  assert.equal(evaluateAchievements([sweep]).get(`legend-${LEGEND.id}`), sweep.at);
});

test("winning after trailing 0-2 unlocks Down Two", () => {
  const comeback = seriesEvent(day(3), ROSTER, FROM_0_2);
  assert.equal(evaluateAchievements([comeback]).get("down-0-2"), comeback.at);
});

test("three series won in a row unlock Hat Trick at the third", () => {
  const wins = [1, 2, 3].map((d) => seriesEvent(day(d), ROSTER, SWEEP));
  assert.equal(evaluateAchievements(wins).get("streak-3"), wins[2].at);
});

test("events given out of order are replayed oldest first: each unlock is dated by its earliest event", () => {
  const sweep = seriesEvent(day(1), ROSTER, SWEEP);
  const loss = seriesEvent(day(2), ROSTER, SWEPT);
  const comeback = seriesEvent(day(3), ROSTER, FROM_0_2);
  const u = evaluateAchievements([comeback, loss, sweep]);
  assert.equal(u.get("played-1"), sweep.at);
  assert.equal(u.get("won-1"), sweep.at);
  assert.equal(u.get("swept"), loss.at);
  assert.equal(u.get("down-0-2"), comeback.at);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a lost series unlocks played-1 and swept, but not won-1", () => {
  const loss = seriesEvent(day(2), ROSTER, SWEPT);
  const u = evaluateAchievements([loss]);
  assert.equal(u.get("played-1"), loss.at);
  assert.equal(u.get("swept"), loss.at);
  assert.ok(!u.has("won-1"));
});

test("a series won 4-1 does not unlock Clean Sweep", () => {
  const fourOne = seriesEvent(day(1), ROSTER, [[90, 100], ...SWEEP]);
  const u = evaluateAchievements([fourOne]);
  assert.equal(u.get("won-1"), fourOne.at);
  assert.ok(!u.has("sweep"));
});

test("a series where every game is won or lost by 2 or more does not unlock By a Hair", () => {
  const wide = seriesEvent(day(1), ROSTER, [
    [110, 100],
    [120, 95],
    [102, 100],
    [98, 100],
    [130, 99],
  ]);
  assert.ok(!evaluateAchievements([wide]).has("by-one"));
});

test("three wins with a loss between them do not unlock Hat Trick", () => {
  const events = [
    seriesEvent(day(1), ROSTER, SWEEP),
    seriesEvent(day(2), ROSTER, SWEEP),
    seriesEvent(day(3), ROSTER, SWEPT),
    seriesEvent(day(4), ROSTER, SWEEP),
  ];
  assert.ok(!evaluateAchievements(events).has("streak-3"));
});

test("a comeback from 0-2 that never trailed 1-3 does not unlock Down 3-1", () => {
  assert.ok(!evaluateAchievements([seriesEvent(day(3), ROSTER, FROM_0_2)]).has("down-1-3"));
});

// ── Invalid input ────────────────────────────────────────────────────

test("no events unlock nothing", () => {
  assert.equal(evaluateAchievements([]).size, 0);
});

test("a row with a broken roster slot still counts as a played and won series", () => {
  const bad = seriesEvent(day(1), ROSTER, SWEEP, { user_roster: [null] as unknown as GameRecord["user_roster"] });
  const u = evaluateAchievements([bad]);
  assert.equal(u.get("played-1"), bad.at);
  assert.equal(u.get("won-1"), bad.at);
  assert.equal(u.get("sweep"), bad.at);
});

test("an old row with no series log or roster counts as a played and won series", () => {
  const old = seriesEvent(day(1), ROSTER, SWEEP, {
    series_log: null as unknown as GameRecord["series_log"],
    user_roster: null as unknown as GameRecord["user_roster"],
  });
  const u = evaluateAchievements([old]);
  assert.equal(u.get("played-1"), old.at);
  assert.equal(u.get("won-1"), old.at);
});

// ── Retro teams ──────────────────────────────────────────────────────

/** A won series with this roster, each slot's team and season as given. */
function wonWith(slots: { team: string; season?: number }[]) {
  const e = seriesEvent(day(2), ROSTER, SWEEP) as { kind: "game"; at: string; game: GameRecord };
  const roster = e.game.user_roster!.map((s: SavedRosterSlot, i: number) => ({
    ...s,
    team: slots[i]?.team ?? s.team,
    season: slots[i]?.season,
  }));
  return { ...e, game: { ...e.game, user_roster: roster } };
}

test("a series won with a SuperSonics player unlocks the SuperSonics' achievement (their name color and ring)", () => {
  const e = wonWith([{ team: "SuperSonics/Thunder", season: 1996 }]);
  assert.equal(evaluateAchievements([e]).get("retro-SEA"), e.at);
});

test("a Grizzlies player counts for the Vancouver Grizzlies only through 2001", () => {
  assert.ok(evaluateAchievements([wonWith([{ team: "Grizzlies", season: 1999 }])]).has("retro-VAN"));
  assert.ok(!evaluateAchievements([wonWith([{ team: "Grizzlies", season: 2012 }])]).has("retro-VAN"));
  assert.ok(!evaluateAchievements([wonWith([{ team: "Grizzlies" }])]).has("retro-VAN"), "no season: not counted");
});
