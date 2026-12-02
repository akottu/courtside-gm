// The profile page's record (computeProfileStats): wins, losses, win %, average team, best team,
// per-pool records and the current streak, from the GM's saved games, newest first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "@/domain/players/categories";
import { computeProfileStats } from "@/domain/simulation/stats";
import { savedGame } from "../../helpers/progression";

const HOF = CATEGORIES[0];
const OTHER = CATEGORIES[1];
const g = (won: boolean, rating: number, category: string = HOF.id) =>
  savedGame({ user_won: won, user_avg_rating: rating, category, series_result: won ? "4-2" : "2-4" });

// ── Happy ────────────────────────────────────────────────────────────

test("all wins give a perfect record and a win streak covering every game", () => {
  const s = computeProfileStats([g(true, 90), g(true, 88), g(true, 86)]);
  assert.deepEqual([s.gamesPlayed, s.wins, s.losses, s.winPct], [3, 3, 0, 100]);
  assert.deepEqual(s.streak, { type: "win", count: 3 });
});

test("the streak counts only the most recent unbroken run, read from the front (newest first)", () => {
  // Newest first: L, L, W, L
  const games = [g(false, 80), g(false, 81), g(true, 82), g(false, 83)];
  assert.deepEqual(computeProfileStats(games).streak, { type: "loss", count: 2 });
});

test("win percentage is rounded to one decimal place", () => {
  assert.equal(computeProfileStats([g(true, 80), g(false, 80), g(false, 80)]).winPct, 33.3);
  assert.equal(computeProfileStats([g(true, 80), g(true, 80), g(false, 80)]).winPct, 66.7);
});

test("average team rating is rounded to one decimal place", () => {
  assert.equal(computeProfileStats([g(true, 90), g(true, 85), g(true, 85)]).avgTeamRating, 86.7);
});

test("the best team is the game with the highest team rating, win or lose", () => {
  const best = g(false, 93, OTHER.id);
  const s = computeProfileStats([g(true, 84), best, g(true, 90)]);
  assert.deepEqual(s.bestTeam, {
    gameId: best.id,
    avgRating: 93,
    category: OTHER.id,
    categoryName: OTHER.name,
    playedAt: best.played_at,
    userWon: false,
  });
});

test("per-pool records count games, wins, losses, win % and the best rating, most-played first", () => {
  const s = computeProfileStats([
    g(true, 80, OTHER.id),
    g(false, 88, HOF.id),
    g(true, 92, OTHER.id),
    g(false, 85, OTHER.id),
  ]);
  assert.deepEqual(s.byCategory, [
    { category: OTHER.id, name: OTHER.name, games: 3, wins: 2, losses: 1, winPct: 66.7, bestRating: 92 },
    { category: HOF.id, name: HOF.name, games: 1, wins: 0, losses: 1, winPct: 0, bestRating: 88 },
  ]);
});

test("pools with the same number of games are ordered by name", () => {
  const s = computeProfileStats([g(true, 80, HOF.id), g(true, 80, OTHER.id)]);
  assert.deepEqual(
    s.byCategory.map((c) => c.name),
    [HOF.name, OTHER.name].sort((x, y) => x.localeCompare(y)),
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("no games give an empty record, a zero-length win streak and no best team", () => {
  const s = computeProfileStats([]);
  assert.deepEqual([s.gamesPlayed, s.wins, s.losses, s.winPct, s.avgTeamRating], [0, 0, 0, 0, 0]);
  assert.deepEqual(s.byCategory, []);
  assert.equal(s.bestTeam, null);
  assert.deepEqual(s.streak, { type: "win", count: 0 });
});

test("the same games oldest first give a different streak, so callers must pass newest first", () => {
  const newestFirst = [g(true, 80), g(false, 80), g(false, 80)];
  assert.deepEqual(computeProfileStats(newestFirst).streak, { type: "win", count: 1 });
  assert.deepEqual(computeProfileStats([...newestFirst].reverse()).streak, { type: "loss", count: 2 });
});

// ── Invalid input ────────────────────────────────────────────────────

test("ratings stored as strings (Postgres numeric) are read as numbers", () => {
  const s = computeProfileStats([{ ...g(true, 0), user_avg_rating: "91.4" as unknown as number }]);
  assert.equal(s.bestTeam?.avgRating, 91.4);
  assert.equal(s.avgTeamRating, 91.4);
  assert.equal(s.byCategory[0].bestRating, 91.4);
});
