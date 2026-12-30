/**
 * Action: last week's Featured GMs are picked from the week's saved games (src/domain/progression/weeklyFeatures
 * pickFeaturedGms): one GM a category, bots never, and a category nobody qualifies for is left out.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BEST_RECORD_MIN, pickFeaturedGms } from "@/domain/progression/weeklyFeatures";
import { weekGame, weekGames, series } from "../../../helpers/weekGames";

const isBot = (id: string) => id.startsWith("bot-");
const pickOf = (games: Parameters<typeof pickFeaturedGms>[0], category: string) =>
  pickFeaturedGms(games, isBot).find((p) => p.category === category);

// ── Happy path ────────────────────────────────────────────────────────────────

test("Most wins goes to the GM with the most wins, the better record breaking a tie", () => {
  const games = [
    ...weekGames(3, { userId: "ann" }),
    ...weekGames(4, { userId: "ben" }),
    ...weekGames(4, { userId: "cat" }),
    weekGame({ userId: "cat", userWon: false }),
  ];
  assert.deepEqual(pickOf(games, "most-wins"), {
    category: "most-wins",
    userId: "ben",
    stat: "4 wins",
    detail: "4-0 on the week",
  });
});

test("Best record goes to the best win rate among GMs with at least BEST_RECORD_MIN series", () => {
  const games = [
    // Ann is 3-0 but too few series; Ben is 9-1; Cat 10-2.
    ...weekGames(3, { userId: "ann" }),
    ...weekGames(BEST_RECORD_MIN - 1, { userId: "ben" }),
    weekGame({ userId: "ben", userWon: false }),
    ...weekGames(10, { userId: "cat" }),
    ...weekGames(2, { userId: "cat", userWon: false }),
  ];
  const pick = pickOf(games, "best-record");
  assert.equal(pick?.userId, "ben");
  assert.equal(pick?.stat, "9-1");
});

test("Biggest climb sums the online rating gained in head-to-head games only", () => {
  const games = [
    ...series("ann", "ben", [[100, 90]], { gain: 12 }),
    ...series("ann", "cat", [[100, 90]], { gain: 9 }),
    ...series("ben", "cat", [[100, 90]], { gain: 15 }),
    // A CPU game's rating change (none should be stored) doesn't count.
    weekGame({ userId: "cat", ratingChange: 100 }),
  ];
  const pick = pickOf(games, "biggest-climb");
  assert.deepEqual([pick?.userId, pick?.stat], ["ann", "+21"]);
});

test("Legend slayer counts wins over the Legend CPU, not other levels or people", () => {
  const games = [
    ...weekGames(2, { userId: "ann", cpuTier: "legend" }),
    ...weekGames(5, { userId: "ben", cpuTier: "all-star" }),
    weekGame({ userId: "cat", cpuTier: "legend" }),
    weekGame({ userId: "cat", cpuTier: "legend", userWon: false }),
  ];
  assert.deepEqual([pickOf(games, "legend-slayer")?.userId, pickOf(games, "legend-slayer")?.stat], ["ann", "2 wins"]);
});

test("Mode explorer and Pool hopper count the different modes and pools won in", () => {
  const games = [
    weekGame({ userId: "ann", mode: "standard" }),
    weekGame({ userId: "ann", mode: "blacktop" }),
    weekGame({ userId: "ann", mode: "deficit" }),
    weekGame({ userId: "ben", category: "modern-day" }),
    weekGame({ userId: "ben", category: "90s" }),
  ];
  assert.deepEqual([pickOf(games, "mode-explorer")?.userId, pickOf(games, "mode-explorer")?.stat], ["ann", "3 modes"]);
  assert.deepEqual([pickOf(games, "pool-hopper")?.userId, pickOf(games, "pool-hopper")?.stat], ["ben", "2 pools"]);
});

test("Penny pincher sums the money left over across wins", () => {
  const games = [
    ...weekGames(3, { userId: "ann", budget: 25, spent: 22 }),
    weekGame({ userId: "ben", budget: 25, spent: 10 }),
    // Money left in a loss doesn't count.
    weekGame({ userId: "cat", budget: 25, spent: 0, userWon: false }),
  ];
  assert.deepEqual(pickOf(games, "penny-pincher"), {
    category: "penny-pincher",
    userId: "ben",
    stat: "$15 left",
    detail: "Unspent across 1 win",
  });
});

test("Penny pincher ties go to the GM with more wins", () => {
  const games = [...weekGames(3, { userId: "ann", spent: 20 }), weekGame({ userId: "ben", spent: 10 })];
  assert.equal(pickOf(games, "penny-pincher")?.userId, "ann");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a bot is never a Featured GM, however many wins it has", () => {
  const games = [...weekGames(9, { userId: "bot-1", cpuTier: "legend" }), weekGame({ userId: "ann" })];
  assert.ok(pickFeaturedGms(games, isBot).every((p) => p.userId === "ann"));
});

test("a week with only losses features no GM", () => {
  assert.deepEqual(pickFeaturedGms(weekGames(3, { userWon: false }), isBot), []);
});

test("Mode explorer and Pool hopper need wins in two modes or pools", () => {
  const games = weekGames(5, { userId: "ann" });
  assert.equal(pickOf(games, "mode-explorer"), undefined);
  assert.equal(pickOf(games, "pool-hopper"), undefined);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no games features nobody", () => {
  assert.deepEqual(pickFeaturedGms([], isBot), []);
});

test("a roster that went over budget leaves nothing over, rather than taking from his total", () => {
  // Ann: $0 left in one win (not -$15), $20 in another; Ben $18.
  const games = [
    weekGame({ userId: "ann", budget: 25, spent: 40 }),
    weekGame({ userId: "ann", budget: 25, spent: 5 }),
    weekGame({ userId: "ben", budget: 25, spent: 7 }),
  ];
  assert.deepEqual([pickOf(games, "penny-pincher")?.userId, pickOf(games, "penny-pincher")?.stat], ["ann", "$20 left"]);
});
