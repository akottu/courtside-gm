// Perfect Team's prices (pricePool, src/domain/modes/perfectTeam.ts): from each
// player's rating within the pool, the best $12 and the weakest $1, never
// cheaper for a better player; five stars never fit in $25 and the five
// cheapest always do. When one player far below the rest would make everyone
// else too dear, prices go by rank instead.
// Invalid input: n/a, the pool is a seeded draw of a real pool.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PERFECT_BUDGET,
  PERFECT_MAX_PRICE,
  PERFECT_MIN_PRICE,
  costOf,
  pricePool,
  type PricedPlayer,
} from "@/domain/modes/perfectTeam";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { madeUpPlayer } from "../../helpers/draft";

const byRating = (p: PricedPlayer[]) => [...p].sort((a, b) => b.player.rating - a.player.rating);
const cheapestFive = (p: PricedPlayer[]) => [...p].sort((a, b) => a.price - b.price).slice(0, 5);

// ── Happy ────────────────────────────────────────────────────────────

test("in a real draw the best player costs $12 and the weakest $1, never cheaper for better", () => {
  for (const pool of ["modern-day", "all-stars", "lakers-legends"]) {
    const sorted = byRating(pricePool(withSeed(`pp-${pool}`, () => drawPool(pool))));
    assert.equal(sorted[0].price, PERFECT_MAX_PRICE, pool);
    assert.equal(sorted[sorted.length - 1].price, PERFECT_MIN_PRICE, pool);
    for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].price <= sorted[i - 1].price, `${pool} #${i}`);
  }
});

test("the five best never fit in the budget, and the five cheapest always do", () => {
  for (const pool of ["modern-day", "all-stars", "lakers-legends"]) {
    const priced = pricePool(withSeed(`pp-fit-${pool}`, () => drawPool(pool)));
    assert.ok(costOf(byRating(priced).slice(0, 5)) > PERFECT_BUDGET, pool);
    assert.ok(costOf(cheapestFive(priced)) <= PERFECT_BUDGET, pool);
  }
});

test("prices curve: a player halfway between the weakest and best costs well under halfway", () => {
  const pool = [60, 80, 100].map((r) => madeUpPlayer(r, ["SF"]));
  const mid = pricePool(pool).find((p) => p.player.rating === 80)!;
  assert.ok(mid.price < (PERFECT_MIN_PRICE + PERFECT_MAX_PRICE) / 2, `${mid.price}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("one player far below the rest switches to prices by rank, so the five cheapest still fit", () => {
  // By rating, everyone but the 40 would cost $10 or more.
  const pool = [40, 88, 89, 90, 91, 92, 93, 94, 95, 96].map((r) => madeUpPlayer(r, ["SF"]));
  const priced = pricePool(pool);
  assert.ok(costOf(cheapestFive(priced)) <= PERFECT_BUDGET, `${costOf(cheapestFive(priced))}`);
  const sorted = byRating(priced);
  assert.equal(sorted[0].price, PERFECT_MAX_PRICE);
  assert.equal(sorted[sorted.length - 1].price, PERFECT_MIN_PRICE);
});

test("priced by rank, players with the same rating share a price", () => {
  const pool = [40, 90, 90, 91, 92, 93, 94, 95, 96, 96].map((r) => madeUpPlayer(r, ["SF"]));
  const priced = pricePool(pool);
  const at = (r: number) => new Set(priced.filter((p) => p.player.rating === r).map((p) => p.price));
  assert.equal(at(90).size, 1);
  assert.equal(at(96).size, 1);
});

test("a pool where everyone is rated the same prices them all alike, and five fit", () => {
  const priced = pricePool([85, 85, 85, 85, 85, 85].map((r) => madeUpPlayer(r, ["SF"])));
  assert.equal(new Set(priced.map((p) => p.price)).size, 1);
  assert.ok(costOf(priced.slice(0, 5)) <= PERFECT_BUDGET);
});
