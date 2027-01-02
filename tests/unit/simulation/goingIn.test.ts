/**
 * Action: the results screen's odds going in (src/domain/simulation/goingIn.ts): seriesOddsGoingIn, the chance the
 * user had of taking the series with these rosters, and isUpset / oddsPercent, how the screen shows it.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hasSeriesOdds,
  isUpset,
  oddsFromPowers,
  oddsPercent,
  seriesOddsGoingIn,
  UPSET_ODDS,
} from "@/domain/simulation/goingIn";
import { luckySeriesOdds, teamStrength } from "@/domain/simulation/simulation";
import { standardSpread } from "@/domain/simulation/luck";
import { FIVE_POSITIONS, naturalFive } from "../../helpers/coreSim";
import { madeUpPlayer, rosterOf } from "../../helpers/draft";
import { chemistryBoost } from "@/domain/draft/chemistry";

test("the stronger five is the favourite, by the same odds the series is played at", () => {
  const user = naturalFive(92, 90, 88, 86, 84);
  const cpu = naturalFive(88, 86, 84, 82, 80);
  const odds = seriesOddsGoingIn(user, cpu);
  assert.ok(odds > 0.5, `${odds}`);
  const played = luckySeriesOdds(teamStrength(user), teamStrength(cpu), standardSpread(user, cpu));
  assert.ok(Math.abs(odds - played) < 0.002, `${odds} vs the series' ${played}`);
});

test("the weaker five is the underdog, and the two sides' odds add up to one", () => {
  const a = naturalFive(92, 90, 88, 86, 84);
  const b = naturalFive(88, 86, 84, 82, 80);
  const odds = seriesOddsGoingIn(b, a);
  assert.ok(odds < 0.5, `${odds}`);
  assert.ok(Math.abs(odds + seriesOddsGoingIn(a, b) - 1) < 1e-9);
  assert.equal(seriesOddsGoingIn(a, naturalFive(92, 90, 88, 86, 84)), 0.5);
});

test("chemistry counts: teammates beat the same ratings without it, as they do in the series", () => {
  const teammates = rosterOf(FIVE_POSITIONS.map((pos) => madeUpPlayer(85, [pos], "Celtics")));
  const strangers = naturalFive(85);
  assert.ok(chemistryBoost(teammates) > 0, "the five share a team");
  assert.ok(seriesOddsGoingIn(teammates, strangers) > 0.5);
});

test("an upset is a win as the underdog or a loss as the favourite, past UPSET_ODDS either way", () => {
  assert.equal(isUpset(0.23, true), true);
  assert.equal(isUpset(0.91, false), true);
  assert.equal(isUpset(0.8, true), false, "the favourite winning isn't an upset");
  assert.equal(isUpset(0.4, false), false, "the underdog losing isn't an upset");
  assert.equal(isUpset(UPSET_ODDS, true), false, "exactly at the line is not under it");
  assert.equal(isUpset(0.5, true), false);
});

test("the percent shown is whole and never 0 or 100; odds that aren't a number are never an upset", () => {
  assert.deepEqual([0.8, 0.234, 0.9999, 0.0001, 0.5].map(oddsPercent), [80, 23, 99, 1, 50]);
  assert.equal(isUpset(Number.NaN, true), false);
  assert.equal(isUpset(Number.POSITIVE_INFINITY, false), false);
});

test("a mode's own powers give its odds: an adjustment that closes the gap brings the favourite back toward even", () => {
  const user = naturalFive(92, 90, 88, 86, 84);
  const cpu = naturalFive(88, 86, 84, 82, 80);
  const u = teamStrength(user);
  const c = teamStrength(cpu);
  assert.ok(Math.abs(oddsFromPowers(u, c, user, cpu) - seriesOddsGoingIn(user, cpu)) < 1e-9, "no adjustment: the same");
  const taxed = oddsFromPowers(u - 3, c, user, cpu);
  assert.ok(taxed < seriesOddsGoingIn(user, cpu) && taxed > 0.5, `${taxed}`);
  assert.equal(oddsFromPowers(c, c, user, cpu), 0.5);
});

test("a saved game shows odds only when it was one best-of-7: not a game to 21, a run, or a group mode", () => {
  for (const mode of [null, undefined, "cpu", "pvp_async", "sunk-cost", "luxury-tax"])
    assert.equal(hasSeriesOdds(mode), true, String(mode));
  for (const mode of ["blacktop", "full-gm", "xfactor", "cinderella", "gauntlet", "playoff-run", "survivor", "group"])
    assert.equal(hasSeriesOdds(mode), false, mode);
});
