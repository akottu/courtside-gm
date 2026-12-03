import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bestTeam,
  costOf,
  PERFECT_BUDGET,
  PERFECT_MAX_PRICE,
  PERFECT_MIN_PRICE,
  perfectBreakdown,
  perfectRoster,
  perfectScore,
  percentOfPerfect,
  pricePool,
  type PricedPlayer,
} from "@/domain/modes/perfectTeam";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { drawPool, getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { teamStrength } from "@/domain/simulation/simulation";

const POOL = "modern-day";
const priced = () => pricePool(withSeed("perfect-pool", () => drawPool(POOL)));

/** Every affordable five, for checking the search against brute force. */
function everyFive(all: PricedPlayer[]): PricedPlayer[][] {
  const out: PricedPlayer[][] = [];
  const pick = (start: number, chosen: PricedPlayer[]) => {
    if (chosen.length === 5) {
      if (costOf(chosen) <= PERFECT_BUDGET) out.push(chosen);
      return;
    }
    for (let i = start; i < all.length; i++) pick(i + 1, [...chosen, all[i]]);
  };
  pick(0, []);
  return out;
}

test("Perfect Team: the best player costs the most and the weakest the least, from $1 to $12", () => {
  const p = priced();
  const byRating = [...p].sort((a, b) => b.player.rating - a.player.rating);
  assert.equal(byRating[0].price, PERFECT_MAX_PRICE);
  assert.equal(byRating[byRating.length - 1].price, PERFECT_MIN_PRICE);
  for (let i = 1; i < byRating.length; i++)
    assert.ok(byRating[i].price <= byRating[i - 1].price, "never cheaper for better");
  const fiveBest = byRating.slice(0, 5);
  assert.ok(costOf(fiveBest) > PERFECT_BUDGET, "the five best don't fit in the budget");
  assert.ok(costOf(byRating.slice(-5)) <= PERFECT_BUDGET, "the five cheapest always fit");
});

test("Perfect Team: a team's score is the series' strength plus chemistry, with players in their best positions", () => {
  const picks = priced().slice(3, 8);
  const roster = perfectRoster(picks);
  assert.equal(roster.filter(Boolean).length, 5);
  assert.equal(perfectScore(picks, POOL), teamStrength(roster) + chemistryBoost(roster, POOL));
});

test("Perfect Team: the best team is the top score of every affordable five, and fits the budget", () => {
  const all = priced();
  const best = bestTeam(all, POOL);
  assert.equal(best.picks.length, 5);
  assert.ok(costOf(best.picks) <= PERFECT_BUDGET);
  const top = Math.max(...everyFive(all).map((five) => perfectScore(five, POOL)));
  assert.equal(best.score, top);
  const tied = everyFive(all).filter((five) => Math.abs(perfectScore(five, POOL) - top) < 1e-9).length;
  assert.equal(best.ties, tied, "every five that matches the top score is counted");
});

test("Perfect Team: the best team scores 100% and anything else less", () => {
  assert.equal(percentOfPerfect(90, 90), 100);
  assert.equal(percentOfPerfect(81, 90), 90);
  assert.equal(percentOfPerfect(95, 90), 100, "never above 100");
  assert.equal(percentOfPerfect(50, 0), 0, "no best team, no percentage");
});

test("Perfect Team: the breakdown adds up to the score and names the teammates behind the chemistry", () => {
  const sg = getPool("sg-only");
  const pick = (name: string) => ({ player: sg.find((p) => p.name === name)!, price: 1 });
  const celtics = ["Magic Johnson", "Sam Jones", "Paul Pierce", "Klay Thompson", "Dale Ellis"].map(pick);
  const b = perfectBreakdown(celtics, "sg-only");
  assert.equal(b.score, perfectScore(celtics, "sg-only"));
  assert.equal(b.strength + b.chemistry, b.score);
  assert.ok(b.chemistry > 0);
  assert.deepEqual(
    b.groups.map((g) => [g.team, [...g.names].sort()]),
    [["Celtics", ["Paul Pierce", "Sam Jones"]]],
  );
});

test("Perfect Team: five players from five teams get no chemistry and no teammate groups", () => {
  const sg = getPool("sg-only");
  const pick = (name: string) => ({ player: sg.find((p) => p.name === name)!, price: 1 });
  const apart = ["Magic Johnson", "George Gervin", "Paul Pierce", "Steve Smith", "Jerry Stackhouse"].map(pick);
  const b = perfectBreakdown(apart, "sg-only");
  assert.equal(b.chemistry, 0);
  assert.deepEqual(b.groups, []);
});
