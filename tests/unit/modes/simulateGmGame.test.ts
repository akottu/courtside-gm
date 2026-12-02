/**
 * simulateGmGame (src/domain/modes/fullGm.ts): one Full GM game's score,
 * scored like a Standard game: 70 + 0.7 × strength, +2 for the home team
 * (the user in games 1, 2, 5 and 7), plus each team's capped noise; no ties.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { simulateGmGame } from "@/domain/modes/fullGm";
import { withSeed } from "@/domain/rng";
import { SCORE_SD } from "@/domain/simulation/simulation";
import { seeds } from "../../helpers/draft";

const CAP = 3.5 * SCORE_SD;

// ── Happy ────────────────────────────────────────────────────────────

test("the user is home in games 1, 2, 5 and 7 and the CPU in 3, 4 and 6", () => {
  const home = [1, 2, 3, 4, 5, 6, 7].map((g) => withSeed("gmg", () => simulateGmGame(80, 80, g)).userHomeCourt);
  assert.deepEqual(home, [true, true, false, false, true, false, true]);
});

test("each score stays within the noise cap of 70 + 0.7 × strength (+2 at home)", () => {
  for (const s of seeds("gmg-range", 100)) {
    const r = withSeed(s, () => simulateGmGame(90, 70, 1));
    assert.ok(Math.abs(r.userScore - (70 + 63 + 2)) <= CAP + 1, `${s}: user ${r.userScore}`);
    assert.ok(Math.abs(r.cpuScore - (70 + 49)) <= CAP + 1, `${s}: cpu ${r.cpuScore}`);
    assert.equal(r.userWin, r.userScore > r.cpuScore);
  }
});

test("home court is worth about 2 points a game: equal teams' average margin flips with the venue", () => {
  const margin = (game: number) =>
    seeds("gmg-home", 300).reduce((m, s) => {
      const r = withSeed(s, () => simulateGmGame(80, 80, game));
      return m + r.userScore - r.cpuScore;
    }, 0) / 300;
  const home = margin(1);
  const away = margin(3);
  assert.ok(home > 1 && home < 3, `home ${home}`);
  assert.ok(away < -1 && away > -3, `away ${away}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("no game ends tied, even between equal teams", () => {
  for (const s of seeds("gmg-tie", 300)) {
    const r = withSeed(s, () => simulateGmGame(80, 80 + 2 / 0.7, 1));
    assert.notEqual(r.userScore, r.cpuScore, s);
  }
});

// ── Invalid input ────────────────────────────────────────────────────

test("a game number outside 1-7 counts as a CPU home game", () => {
  for (const g of [0, 8]) assert.equal(withSeed("gmg-bad", () => simulateGmGame(80, 80, g)).userHomeCourt, false);
});
