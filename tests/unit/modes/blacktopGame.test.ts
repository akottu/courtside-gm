/**
 * simulateBlacktopGame: one possession-by-possession game to 21, scoring 1s and 2s.
 * No invalid-input path: it takes two numbers and a game number from the series code; zero strength is the edge case tested.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { simulateBlacktopGame } from "@/domain/modes/blacktop";
import { withSeed } from "@/domain/rng";
import { seeds } from "../../helpers/draft";

test("a game ends as soon as one team reaches 21 (22 off a 2 from 20), and the loser is under 21", () => {
  seeds("bt-game", 40).forEach((s, i) => {
    const r = withSeed(s, () => simulateBlacktopGame(70 + (i % 25), 95 - (i % 25), 1));
    const hi = Math.max(r.userScore, r.cpuScore);
    const lo = Math.min(r.userScore, r.cpuScore);
    assert.ok(hi === 21 || hi === 22, `winner has ${hi}`);
    assert.ok(lo < 21, `loser has ${lo}`);
    assert.equal(r.userWin, r.userScore > r.cpuScore);
    assert.equal(r.game, 1);
  });
});

test("the same seed plays the same game", () => {
  assert.deepEqual(
    withSeed("bt-same", () => simulateBlacktopGame(85, 80, 1)),
    withSeed("bt-same", () => simulateBlacktopGame(85, 80, 1)),
  );
});

test("the result keeps the game number it was played as", () => {
  assert.equal(withSeed("bt-g2", () => simulateBlacktopGame(85, 80, 2)).game, 2);
});

test("the stronger side wins most possession-by-possession games", () => {
  const wins = seeds("bt-odds", 100).filter((s) => withSeed(s, () => simulateBlacktopGame(95, 60, 1)).userWin).length;
  assert.ok(wins > 55, `strong side won ${wins}/100`);
});

test("two teams with no strength still finish with a winner", () => {
  const r = withSeed("bt-zero", () => simulateBlacktopGame(0, 0, 1));
  assert.notEqual(r.userScore, r.cpuScore);
  assert.ok(Math.max(r.userScore, r.cpuScore) >= 21);
});
