/** simulateBlacktopSeries: a Blacktop game, its winner drawn with best-of-7 odds, returned as a 1-0 series. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blacktopSpread, blacktopTeamStrength, simulateBlacktopSeries } from "@/domain/modes/blacktop";
import { luckWinProbability } from "@/domain/simulation/luck";
import { withSeed } from "@/domain/rng";
import { blacktopTeam, seeds } from "../../helpers/draft";

test("one game per series, and the scoreboard agrees with the winner", () => {
  for (const s of seeds("bt-series", 30)) {
    const r = withSeed(s, () => simulateBlacktopSeries(blacktopTeam(85), blacktopTeam(83)));
    assert.equal(r.games.length, 1);
    const [g] = r.games;
    assert.deepEqual([r.userWins, r.cpuWins], r.winner === "user" ? [1, 0] : [0, 1]);
    assert.equal(g.userWin, r.winner === "user");
    assert.equal(g.userScore > g.cpuScore, r.winner === "user");
    assert.ok(Math.max(g.userScore, g.cpuScore) >= 21);
  }
});

test("the same seed plays the same game", () => {
  const user = blacktopTeam(85);
  const cpu = blacktopTeam(80);
  assert.deepEqual(
    withSeed("bt-same", () => simulateBlacktopSeries(user, cpu)),
    withSeed("bt-same", () => simulateBlacktopSeries(user, cpu)),
  );
});

test("the same lineups play the same game again within one seeded run", () => {
  const user = blacktopTeam(85);
  const cpu = blacktopTeam(84);
  const [a, b] = withSeed("bt-twice", () => [simulateBlacktopSeries(user, cpu), simulateBlacktopSeries(user, cpu)]);
  assert.deepEqual(a, b);
});

test("a slightly better three wins as often as the luck curve says (within 0.1 over 200 games)", () => {
  const user = blacktopTeam(80);
  const cpu = blacktopTeam(78);
  const expected = luckWinProbability(
    blacktopTeamStrength(user) - blacktopTeamStrength(cpu),
    blacktopSpread(user, cpu),
  );
  const wins = seeds("bt-odds", 200).filter(
    (s) => withSeed(s, () => simulateBlacktopSeries(user, cpu)).winner === "user",
  );
  assert.ok(Math.abs(wins.length / 200 - expected) < 0.1, `won ${wins.length}/200, curve says ${expected}`);
});

test("two empty rosters still play one game with a winner", () => {
  const r = withSeed("bt-empty", () => simulateBlacktopSeries([null, null, null], [null, null, null]));
  assert.equal(r.games.length, 1);
  assert.equal(r.userWins + r.cpuWins, 1);
});
