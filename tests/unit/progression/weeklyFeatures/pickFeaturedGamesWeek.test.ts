/**
 * Action: last week's Featured games are picked from the week's head-to-head rows
 * (src/domain/progression/weeklyFeatures pickFeaturedGamesWeek): both sides' rows pair into one series, a series no
 * real person played is left out, and each category is a different series.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pickFeaturedGamesWeek, type WeekGame } from "@/domain/progression/weeklyFeatures";
import { SEVEN, SWEEP, series, weekGame } from "../../../helpers/weekGames";

const isBot = (id: string) => id.startsWith("bot-");
const NAMES: Record<string, string> = {
  ann: "Ann",
  ben: "Ben",
  cat: "Cat",
  dan: "Dan",
  eve: "Eve",
  "bot-1": "marcusr",
};
const nameOf = (id: string) => NAMES[id];
const pick = (rows: WeekGame[]) => pickFeaturedGamesWeek(rows, nameOf, isBot);
const pickOf = (rows: WeekGame[], category: string) => pick(rows).find((p) => p.category === category);

/** A 7-game series between two others, so Closest series takes it and leaves the series under test. */
const filler = () => series("dan", "eve", SEVEN, { gain: 1, powers: [70, 70] });
const FIVE: [number, number][] = [
  [100, 90],
  [100, 90],
  [90, 100],
  [100, 90],
  [100, 90],
];

// ── Happy path ────────────────────────────────────────────────────────────────

test("Closest series is the longest series, then the fewest points apart, both sides named", () => {
  const close = series("ann", "ben", SEVEN, { gain: 5 });
  const rows = [...series("cat", "ann", SWEEP), ...close];
  assert.deepEqual(pickOf(rows, "closest"), {
    category: "closest",
    gameId: close[0].id,
    winner: { userId: "ann", name: "Ann", power: 85 },
    loser: { userId: "ben", name: "Ben", power: 85 },
    seriesResult: "4-3",
    detail: "7 games, 9 points apart",
    mode: "standard",
    pool: "modern-day",
    people: ["ann", "ben"],
  });
});

test("Biggest upset is the series whose winner gained the most rating", () => {
  const upset = series("ann", "ben", SWEEP, { gain: 31 });
  const rows = [...filler(), ...series("cat", "ann", SWEEP, { gain: 8 }), ...upset];
  assert.deepEqual(
    [pickOf(rows, "upset")?.gameId, pickOf(rows, "upset")?.detail],
    [upset[0].id, "+31 rating for the winner"],
  );
});

test("Strongest teams is the series with the most power on both sides", () => {
  const strong = series("ann", "ben", SWEEP, { gain: 0, powers: [93, 91] });
  const rows = [...filler(), ...series("cat", "ann", SWEEP, { gain: 0, powers: [88, 80] }), ...strong];
  assert.equal(pickOf(rows, "strongest-teams")?.gameId, strong[0].id);
  assert.equal(pickOf(rows, "strongest-teams")?.detail, "93.0 vs 91.0 team power");
});

test("Biggest comeback is a series won from 0-3 down, ahead of one won from 1-3", () => {
  const fromOneThree: [number, number][] = [
    [100, 90],
    [90, 100],
    [90, 100],
    [90, 100],
    [100, 90],
    [100, 90],
    [100, 90],
  ];
  const fromZeroThree: [number, number][] = [
    [90, 100],
    [90, 100],
    [90, 100],
    [100, 90],
    [100, 90],
    [100, 90],
    [100, 90],
  ];
  // Three 7-game series: Closest takes the one with the smallest margin (the filler), Upset and Strongest teams
  // the next two by gain and power, so give the comebacks neither.
  const zero = series("ann", "ben", fromZeroThree, { gain: 0, powers: [10, 10] });
  const one = series("cat", "ann", fromOneThree, { gain: 0, powers: [10, 10] });
  const rows = [...filler(), ...series("ben", "cat", SWEEP, { gain: 40, powers: [90, 90] }), ...one, ...zero];
  assert.deepEqual(
    [pickOf(rows, "comeback")?.gameId, pickOf(rows, "comeback")?.detail],
    [zero[0].id, "Came back from 0-3 down"],
  );
});

test("Best game by a player is the series with the most points by one player, either side", () => {
  const big = series("ann", "ben", FIVE, { gain: 0, powers: [10, 10], topPts: [38, 61] });
  const rows = [...filler(), ...series("cat", "ann", FIVE, { gain: 0, powers: [10, 10], topPts: [44, 40] }), ...big];
  assert.equal(pickOf(rows, "best-player-game")?.gameId, big[0].id);
  assert.equal(pickOf(rows, "best-player-game")?.detail, "ben star scored 61 in one game");
});

test("Bidding war is the series with the most paid for one player in its draft", () => {
  const war = series("ann", "ben", FIVE, { gain: 0, powers: [10, 10], topBid: [9, 17] });
  const rows = [...filler(), ...series("cat", "ann", FIVE, { gain: 0, powers: [10, 10], topBid: [12, 3] }), ...war];
  assert.equal(pickOf(rows, "bidding-war")?.detail, "$17 for ben buy");
});

test("Rivalry is the closest series of the two GMs who met most, at least twice", () => {
  const first = series("ann", "ben", SWEEP, { gain: 0, powers: [10, 10] });
  const second = series("ben", "ann", FIVE, { gain: 0, powers: [10, 10] });
  const third = series("ann", "ben", SWEEP, { gain: 0, powers: [10, 10] });
  const rows = [...filler(), ...first, ...second, ...third];
  const rivalry = pickOf(rows, "rivalry");
  assert.deepEqual([rivalry?.gameId, rivalry?.detail], [second[0].id, "Met 3 times this week"]);
});

test("a series won from 1-3 down is a comeback from 1-3", () => {
  const fromOneThree: [number, number][] = [
    [100, 90],
    [90, 100],
    [90, 100],
    [90, 100],
    [100, 90],
    [100, 90],
    [100, 90],
  ];
  const one = series("cat", "ann", fromOneThree, { gain: 0, powers: [10, 10] });
  const rows = [...filler(), ...series("ben", "dan", SWEEP, { gain: 0, powers: [90, 90] }), ...one];
  assert.deepEqual(
    [pickOf(rows, "comeback")?.gameId, pickOf(rows, "comeback")?.detail],
    [one[0].id, "Came back from 1-3 down"],
  );
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a series only bots played is never featured", () => {
  assert.deepEqual(pick(series("bot-1", "bot-2", SEVEN)), []);
});

test("a series is featured once: with a single series, only Closest series is picked", () => {
  assert.deepEqual(
    pick(series("ann", "ben", SEVEN, { topPts: [50, 40], topBid: [10, 9] })).map((p) => p.category),
    ["closest"],
  );
});

test("CPU games are never featured games", () => {
  assert.deepEqual(pick([weekGame({ userId: "ann" }), weekGame({ userId: "ben" })]), []);
});

test("a series swept from the start is no comeback; two GMs who met once are no rivalry", () => {
  // Closest takes the filler and Strongest teams the stronger series, leaving Ann and Ben's.
  const rows = [
    ...filler(),
    ...series("cat", "dan", SWEEP, { gain: 0, powers: [90, 90] }),
    ...series("ann", "ben", SWEEP, { gain: 0, powers: [10, 10] }),
  ];
  assert.equal(pickOf(rows, "comeback"), undefined);
  assert.equal(pickOf(rows, "rivalry"), undefined);
});

test("a bot opponent's side keeps its name but only the person is paid", () => {
  const vsBot = series("ann", "bot-1", SEVEN);
  assert.deepEqual(pickOf(vsBot, "closest")?.people, ["ann"]);
  assert.equal(pickOf(vsBot, "closest")?.loser.name, "marcusr");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a series with only one side's row saved is named from that row and links to it", () => {
  const [, loserRow] = series("ann", "ben", SEVEN);
  const p = pickOf([loserRow], "closest");
  assert.deepEqual(
    [p?.gameId, p?.winner, p?.loser.userId],
    [loserRow.id, { userId: null, name: "ann", power: 85 }, "ben"],
  );
});

test("three rows saved at one instant (not one series) are left out", () => {
  const rows = series("ann", "ben", SEVEN);
  rows.push({ ...rows[0], id: "stray", userId: "cat" });
  assert.deepEqual(pick(rows), []);
});

test("two winning rows at one instant are left out", () => {
  const [a, b] = series("ann", "ben", SEVEN);
  assert.deepEqual(pick([a, { ...b, userWon: true }]), []);
});

test("no rows features nothing", () => {
  assert.deepEqual(pick([]), []);
});
