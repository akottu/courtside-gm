/**
 * simulateGmSeries: a best-of-7 series between two Full GM rosters.
 * No invalid-input path beyond empty rosters (tested): rosters always come from a finished draft.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { designateStars, gmSpread, gmTeamStrength, simulateGmSeries } from "@/domain/modes/fullGm";
import { withSeed } from "@/domain/rng";
import { SERIES_GAMES, WINS_TO_TAKE_SERIES, luckySeriesOdds } from "@/domain/simulation/simulation";
import { entry, gmTeam, madeUpPlayer, seeds } from "../../helpers/draft";

test("the series is best of seven and stops as soon as a side takes four", () => {
  for (const s of seeds("gm-series", 40)) {
    const r = withSeed(s, () => simulateGmSeries(gmTeam(85), gmTeam(84)));
    assert.ok(r.games.length >= WINS_TO_TAKE_SERIES && r.games.length <= SERIES_GAMES);
    assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
    assert.ok(Math.min(r.userWins, r.cpuWins) < WINS_TO_TAKE_SERIES);
    assert.equal(r.winner, r.userWins > r.cpuWins ? "user" : "cpu");
    assert.equal(r.userWins, r.games.filter((g) => g.userWin).length);
    r.games.forEach((g, n) => {
      assert.equal(g.game, n + 1);
      assert.notEqual(g.userScore, g.cpuScore, "no ties");
      assert.equal(g.userWin, g.userScore > g.cpuScore);
    });
    assert.equal(r.games[r.games.length - 1].userWin, r.winner === "user", "the last game decides it");
  }
});

test("the user hosts games 1, 2, 5 and 7", () => {
  const all = seeds("gm-home", 30).flatMap((s) => withSeed(s, () => simulateGmSeries(gmTeam(85), gmTeam(85))).games);
  for (const g of all) assert.equal(g.userHomeCourt, [1, 2, 5, 7].includes(g.game), `game ${g.game}`);
});

test("the series reports each side's own Star and Co-Stars", () => {
  const user = gmTeam(85);
  user[3] = entry(madeUpPlayer(97, ["PF"]));
  const cpu = gmTeam(80);
  cpu[0] = entry(madeUpPlayer(97, ["PG"]));
  const r = withSeed("gm-stars", () => simulateGmSeries(user, cpu));
  assert.deepEqual(r.userStars, designateStars(user));
  assert.deepEqual(r.cpuStars, designateStars(cpu));
});

test("the same seed plays the same series", () => {
  const user = gmTeam(85);
  const cpu = gmTeam(83);
  assert.deepEqual(
    withSeed("gm-same", () => simulateGmSeries(user, cpu)),
    withSeed("gm-same", () => simulateGmSeries(user, cpu)),
  );
});

test("the same lineups play the same series again within one seeded run", () => {
  const user = gmTeam(85);
  const cpu = gmTeam(84);
  const [a, b] = withSeed("gm-twice", () => [simulateGmSeries(user, cpu), simulateGmSeries(user, cpu)]);
  assert.deepEqual(a, b);
});

test("a slightly better roster wins as often as the luck curve says (within 0.1 over 200 series)", () => {
  const user = gmTeam(86);
  const cpu = gmTeam(84);
  const expected = luckySeriesOdds(gmTeamStrength(user), gmTeamStrength(cpu), gmSpread(user, cpu));
  const wins = seeds("gm-odds", 200).filter((s) => withSeed(s, () => simulateGmSeries(user, cpu)).winner === "user");
  assert.ok(Math.abs(wins.length / 200 - expected) < 0.1, `won ${wins.length}/200, curve says ${expected}`);
});

test("money left for facilities wins an evenly drafted side more series", () => {
  const user = gmTeam(85);
  const cpu = gmTeam(85);
  const rate = (left: number) =>
    seeds("gm-fac", 80).filter(
      (s) =>
        withSeed(s, () => simulateGmSeries(user, cpu, undefined, undefined, { user: left, cpu: 0 })).winner === "user",
    ).length;
  assert.ok(rate(40) > rate(0) + 15, `with $40 left ${rate(40)}/80, with none ${rate(0)}/80`);
});

test("two empty rosters still play a full series to four wins", () => {
  const r = withSeed("gm-empty", () => simulateGmSeries(Array(13).fill(null), Array(13).fill(null)));
  assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
});
