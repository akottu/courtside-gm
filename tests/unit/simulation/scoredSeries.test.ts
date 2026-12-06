/**
 * Action: a Gauntlet series decided by team score alone (simulateScoredSeries,
 * src/domain/simulation/simulation): the higher team score always takes it,
 * equal scores go to more chemistry, then to the user. No upsets.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulateScoredSeries, teamStrength } from "@/domain/simulation/simulation";
import { getPool } from "@/domain/players/pools";
import type { Roster } from "@/domain/types";

const pool = [...getPool("modern-day")].sort((a, b) => b.rating - a.rating);
const roster = (players: typeof pool): Roster =>
  players.slice(0, 5).map((p) => ({ player: p, paid: 1, userBid: 1, cpuBid: 0 }));
const strong = roster(pool.slice(0, 5));
const weak = roster(pool.slice(-5));

// ── Happy ────────────────────────────────────────────────────────────

test("the higher team score takes the series every time, whatever the games' luck", () => {
  assert.ok(teamStrength(strong) > teamStrength(weak));
  for (let i = 0; i < 40; i++) {
    assert.equal(simulateScoredSeries(strong, weak, "modern-day", `t:${i}`).winner, "user", `seed ${i}`);
    assert.equal(simulateScoredSeries(weak, strong, "modern-day", `u:${i}`).winner, "cpu", `seed ${i}`);
  }
});

test("a series is four wins to at most three, with a score for every game", () => {
  const s = simulateScoredSeries(strong, weak, "modern-day", "shape");
  assert.equal(s.userWins, 4);
  assert.ok(s.cpuWins <= 3);
  assert.equal(s.games.length, s.userWins + s.cpuWins);
  for (const g of s.games) assert.equal(g.userWin, g.userScore > g.cpuScore);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("identical teams (same score, same chemistry) go to the user", () => {
  for (let i = 0; i < 20; i++)
    assert.equal(simulateScoredSeries(strong, strong, "modern-day", `tie:${i}`).winner, "user");
});

// ── Invalid ──────────────────────────────────────────────────────────

test("with no pool given (no chemistry), team score still decides it", () => {
  assert.equal(simulateScoredSeries(weak, strong, undefined, "nopool").winner, "cpu");
});
