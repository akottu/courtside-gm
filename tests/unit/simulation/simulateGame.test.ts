/**
 * simulateGame: one Standard game's score from the two (luck-adjusted)
 * strengths: 70 + 0.7 × strength, +2 for the home team, plus each team's
 * noise (noiseScale 0 turns the noise off, so scores are exact).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { withSeed } from "@/domain/rng";
import { HOME_COURT_BONUS, simulateGame } from "@/domain/simulation/simulation";
import { seeds } from "../../helpers/draft";

const quiet = (user: number, cpu: number, game: number) => withSeed("sg", () => simulateGame(user, cpu, game, "sg", 0));

// ── Happy ────────────────────────────────────────────────────────────

test("in games 1, 2, 5 and 7 the user is home and an equal team wins by the home-court bonus", () => {
  for (const game of [1, 2, 5, 7]) {
    const r = quiet(80, 80, game);
    assert.equal(r.userHomeCourt, true, `game ${game}`);
    assert.deepEqual([r.userScore, r.cpuScore], [128, 126], `game ${game}`);
    assert.equal(r.userWin, true, `game ${game}`);
    assert.equal(r.game, game);
  }
});

test("a stronger team scores 0.7 a point more per point of strength", () => {
  const r = quiet(90, 80, 3);
  assert.deepEqual([r.userScore, r.cpuScore], [133, 128]);
});

test("each team's noise is scaled by noiseScale: half the scale, about half the swing", () => {
  const swing = (scale: number) => {
    let total = 0;
    for (const s of seeds("sg-scale", 200)) {
      const r = withSeed(s, () => simulateGame(90, 60, 3, "sg", scale));
      total += Math.abs(r.userScore - (70 + 0.7 * 90));
    }
    return total / 200;
  };
  const full = swing(1);
  const half = swing(0.5);
  assert.ok(full > 2.5, `full swing ${full}`);
  assert.ok(half / full > 0.4 && half / full < 0.6, `half ${half} vs full ${full}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("in games 3, 4 and 6 the CPU is home and the user's equal team loses by the home-court bonus", () => {
  for (const game of [3, 4, 6]) {
    const r = quiet(80, 80, game);
    assert.equal(r.userHomeCourt, false, `game ${game}`);
    assert.equal(r.cpuScore - r.userScore, HOME_COURT_BONUS, `game ${game}`);
    assert.equal(r.userWin, false, `game ${game}`);
  }
});

test("a tie is broken by a coin flip that adds one point to either side", () => {
  // The user's home bonus exactly makes up the CPU's edge: both project to 128.
  const cpu = 80 + HOME_COURT_BONUS / 0.7;
  const results = seeds("sg-tie", 40).map((s) => withSeed(s, () => simulateGame(80, cpu, 1, "sg", 0)));
  for (const r of results) {
    assert.equal(Math.abs(r.userScore - r.cpuScore), 1);
    assert.equal(Math.min(r.userScore, r.cpuScore), 128);
    assert.equal(r.userWin, r.userScore > r.cpuScore);
  }
  const userWon = results.filter((r) => r.userWin).length;
  assert.ok(userWon >= 10 && userWon <= 30, `user won ${userWon}/40 coin flips`);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a game number outside 1-7 counts as a CPU home game", () => {
  for (const game of [0, 8, -1]) {
    const r = quiet(80, 80, game);
    assert.equal(r.userHomeCourt, false, `game ${game}`);
    assert.deepEqual([r.userScore, r.cpuScore], [126, 128], `game ${game}`);
  }
});
