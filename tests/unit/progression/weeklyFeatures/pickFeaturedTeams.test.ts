/**
 * Action: last week's Featured teams are picked from the week's saved wins (src/domain/progression/weeklyFeatures
 * pickFeaturedTeams): each category a different game, bots and losses never, and Franchise loyalists and Out of
 * position never from a pool that leans on one team or position.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pickFeaturedTeams, type PoolLean, type WeekGame } from "@/domain/progression/weeklyFeatures";
import { weekGame } from "../../../helpers/weekGames";

const isBot = (id: string) => id.startsWith("bot-");
const PLAIN: PoolLean = { oneTeam: false, onePosition: false };
const plain = () => PLAIN;
const pickOf = (games: WeekGame[], category: string, lean: (pool: string) => PoolLean = plain) =>
  pickFeaturedTeams(games, isBot, lean).find((p) => p.category === category);

const roster = (over: Partial<WeekGame["roster"][number]>[]): WeekGame["roster"] =>
  ["PG", "SG", "SF", "PF", "C"].map((pos, i) => ({
    name: `P${i}`,
    team: `Team ${i}`,
    season: 2020,
    positions: [pos],
    assigned: pos,
    ...over[i],
  }));
const LOYAL = roster([{ team: "Bulls" }, { team: "Bulls" }, { team: "Bulls" }]);
const MISPLACED = roster([{ assigned: "C" }, { assigned: "PG" }, { assigned: "SG" }]);

// ── Happy path ────────────────────────────────────────────────────────────────

test("Strongest team is the most powerful win, with its roster and pool", () => {
  const top = weekGame({ userId: "ben", power: 92.4, category: "90s" });
  const pick = pickOf([weekGame({ power: 85 }), top], "strongest");
  assert.deepEqual(
    { ...pick, roster: pick?.roster.length },
    {
      category: "strongest",
      gameId: top.id,
      userId: "ben",
      stat: "92.4",
      detail: "Won 4-2",
      power: 92.4,
      mode: "standard",
      pool: "90s",
      roster: 5,
    },
  );
});

test("each team is featured once: the strongest win isn't also the Best bargain", () => {
  const cheapAndStrong = weekGame({ power: 95, spent: 10 });
  const cheap = weekGame({ power: 82, spent: 12 });
  assert.equal(pickOf([cheapAndStrong, cheap], "strongest")?.gameId, cheapAndStrong.id);
  assert.equal(pickOf([cheapAndStrong, cheap], "best-bargain")?.gameId, cheap.id);
});

test("Best bargain is the most powerful win that cost half the budget or less", () => {
  const strong = weekGame({ power: 95, spent: 20 });
  const half = weekGame({ power: 84, spent: 12, budget: 24 });
  const over = weekGame({ power: 88, spent: 13, budget: 25 });
  const pick = pickOf([strong, half, over], "best-bargain");
  assert.deepEqual([pick?.gameId, pick?.stat], [half.id, "84.0 for $12"]);
});

test("Underdog champs is the win with the most power against it", () => {
  const small = weekGame({ power: 80, oppPower: 82 });
  const big = weekGame({ power: 76, oppPower: 84.5 });
  const pick = pickOf([weekGame({ power: 99 }), small, big], "underdog");
  assert.deepEqual([pick?.gameId, pick?.stat], [big.id, "−8.5"]);
});

test("One-man army is the win where one player scored the biggest share of the points", () => {
  const solo = weekGame({ topShare: { name: "Jordan", share: 0.41 } });
  const spread = weekGame({ topShare: { name: "Kidd", share: 0.24 } });
  const pick = pickOf([weekGame({ power: 99 }), spread, solo], "one-man-army");
  assert.deepEqual([pick?.gameId, pick?.stat, pick?.detail], [solo.id, "41%", "Jordan's share of the points"]);
});

test("Time travelers is the win whose seasons span the most years", () => {
  const wide = weekGame({ roster: roster([{ season: 1962 }, {}, {}, {}, { season: 2024 }]) });
  const narrow = weekGame({ roster: roster([{ season: 1990 }, {}, {}, {}, { season: 2001 }]) });
  const pick = pickOf([weekGame({ power: 99 }), narrow, wide], "time-travelers");
  assert.deepEqual([pick?.gameId, pick?.stat, pick?.detail], [wide.id, "62 years", "Seasons 1962 to 2024"]);
});

test("Franchise loyalists is a win with three or more from one team", () => {
  const loyal = weekGame({ roster: LOYAL });
  const pick = pickOf([weekGame({ power: 99 }), loyal], "franchise-loyalists");
  assert.deepEqual([pick?.gameId, pick?.stat], [loyal.id, "3 Bulls"]);
});

test("Out of position is the win with the most players out of their positions", () => {
  const misplaced = weekGame({ roster: MISPLACED });
  const pick = pickOf([weekGame({ power: 99 }), misplaced], "out-of-position");
  assert.deepEqual([pick?.gameId, pick?.stat], [misplaced.id, "3 of 5"]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a pool mostly of one team doesn't count for Franchise loyalists", () => {
  const loyal = weekGame({ roster: LOYAL, category: "bulls-legends" });
  const lean = (pool: string) => (pool === "bulls-legends" ? { oneTeam: true, onePosition: false } : PLAIN);
  // The stronger win takes Strongest team, so only the pool keeps the loyal team out.
  assert.equal(pickOf([weekGame({ power: 99 }), loyal], "franchise-loyalists", lean), undefined);
  assert.equal(
    pickOf([weekGame({ power: 99 }), loyal], "franchise-loyalists")?.gameId,
    loyal.id,
    "fixture: it would count",
  );
});

test("a pool of one position doesn't count for Out of position", () => {
  const misplaced = weekGame({ roster: MISPLACED, category: "centers-only" });
  const lean = (pool: string) => (pool === "centers-only" ? { oneTeam: false, onePosition: true } : PLAIN);
  assert.equal(pickOf([weekGame({ power: 99 }), misplaced], "out-of-position", lean), undefined);
  assert.equal(
    pickOf([weekGame({ power: 99 }), misplaced], "out-of-position")?.gameId,
    misplaced.id,
    "fixture: it would count",
  );
});

test("losses and bots' teams are never featured", () => {
  const games = [weekGame({ userWon: false, power: 99 }), weekGame({ userId: "bot-1", power: 98 })];
  assert.deepEqual(pickFeaturedTeams(games, isBot, plain), []);
});

test("two from one team aren't Franchise loyalists; a roster in position isn't Out of position", () => {
  const games = [weekGame({ roster: roster([{ team: "Bulls" }, { team: "Bulls" }]) })];
  assert.equal(pickOf(games, "franchise-loyalists"), undefined);
  assert.equal(pickOf(games, "out-of-position"), undefined);
});

test("a Blacktop guard in the Guard slot isn't out of position; a center there is", () => {
  const three = (assigned: string[], positions: string[][]) =>
    assigned.map((a, i) => ({ name: `B${i}`, team: `T${i}`, season: 2020, positions: positions[i], assigned: a }));
  const inPlace = weekGame({ mode: "blacktop", roster: three(["Guard", "Wing", "Big"], [["SG"], ["SF"], ["C"]]) });
  const misfit = weekGame({ mode: "blacktop", roster: three(["Guard", "Wing", "Big"], [["C"], ["SF"], ["C"]]) });
  assert.equal(pickOf([weekGame({ power: 99 }), inPlace], "out-of-position"), undefined);
  const pick = pickOf([weekGame({ power: 99 }), misfit], "out-of-position");
  assert.deepEqual([pick?.gameId, pick?.stat], [misfit.id, "1 of 3"]);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a saved win with no roster (an old or odd row) is never featured", () => {
  assert.deepEqual(pickFeaturedTeams([weekGame({ roster: [], power: 99 })], isBot, plain), []);
});

test("a slot it doesn't know (a bench label) never counts as out of position", () => {
  const games = [
    weekGame({ power: 99 }),
    weekGame({ roster: roster([{ assigned: "Bench" }, { assigned: "6th Man" }]) }),
  ];
  assert.equal(pickOf(games, "out-of-position"), undefined);
});

test("a roster with no seasons saved isn't a Time travelers team", () => {
  const games = [weekGame({ roster: roster([0, 1, 2, 3, 4].map(() => ({ season: null }))) })];
  assert.equal(pickOf(games, "time-travelers"), undefined);
});
