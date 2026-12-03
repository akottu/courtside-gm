// The best Perfect Team the budget can buy (bestTeam,
// src/domain/modes/perfectTeam.ts): the top score of every affordable five,
// and how many fives tie it.
// Invalid input: n/a, the pool is a priced draw (pricePool).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PERFECT_BUDGET,
  bestTeam,
  costOf,
  perfectScore,
  pricePool,
  type PricedPlayer,
} from "@/domain/modes/perfectTeam";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { madeUpPlayer } from "../../helpers/draft";

const POOL = "modern-day";
const PRICED = pricePool(withSeed("bt-pool", () => drawPool(POOL)));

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
const FIVES = everyFive(PRICED);
const TOP = Math.max(...FIVES.map((f) => perfectScore(f, POOL)));

// ── Happy ────────────────────────────────────────────────────────────

test("the best team is five players within the budget, scoring the top of every affordable five", () => {
  const best = bestTeam(PRICED, POOL);
  assert.equal(best.picks.length, 5);
  assert.ok(costOf(best.picks) <= PERFECT_BUDGET);
  assert.equal(best.score, TOP);
  assert.equal(perfectScore(best.picks, POOL), best.score);
});

test("every five that matches the top score is counted as a tie", () => {
  const tied = FIVES.filter((f) => Math.abs(perfectScore(f, POOL) - TOP) < 1e-9).length;
  assert.equal(bestTeam(PRICED, POOL).ties, tied);
});

test("identical players make many perfect teams: six alike, any five of them, is six ties", () => {
  const six = Array.from({ length: 6 }, () => ({ player: madeUpPlayer(80, ["SF"]), price: 5 }));
  assert.equal(bestTeam(six, POOL).ties, 6);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the best team is never over budget even when a dearer five scores more", () => {
  const stars = ["PG", "SG", "SF", "PF", "C"].map((pos) => ({ player: madeUpPlayer(99, [pos]), price: 6 }));
  const cheap = ["PG", "SG", "SF", "PF", "C"].map((pos) => ({ player: madeUpPlayer(70, [pos]), price: 1 }));
  const best = bestTeam([...stars, ...cheap], POOL);
  assert.ok(costOf(best.picks) <= PERFECT_BUDGET, `${costOf(best.picks)}`);
  assert.ok(best.picks.some((p) => p.player.rating === 70));
});

test("a pool where no five fit the budget has no best team", () => {
  const dear = Array.from({ length: 6 }, () => ({ player: madeUpPlayer(90, ["SF"]), price: 6 }));
  const best = bestTeam(dear, POOL);
  assert.deepEqual(best.picks, []);
  assert.equal(best.ties, 0);
});
