/**
 * botSpendPlan (src/domain/modes/franchiseBotSpend.ts): how much a Franchise
 * of the Month bot keeps back so the month ends on the Elite Campus ($40), how
 * much it can spend now, how flush it is, the most it pays for one lot, and
 * how likely it is to shop in a pass.
 */
import { BOT_PASSES_PER_DAY } from "@/domain/pvp/botSchedule";
import assert from "node:assert/strict";
import { test } from "node:test";
import { botSpendPlan } from "@/domain/modes/franchiseBotSpend";

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual}`);

// ── Happy ────────────────────────────────────────────────────────────

test("a full team sitting on $250 near the month's end keeps nothing back and shops for upgrades with all of it", () => {
  // 5.5 days left: about $40 more to come, which covers the $40 it wants at the end.
  const plan = botSpendPlan({ money: 250, daysLeft: 5.5, openSpots: 0, toFill: 0 });
  assert.deepEqual(plan, { reserve: 0, spendable: 250, flush: 1, mostForOne: 250, shopChance: 0.25 });
});

test("on the last day it keeps back $40 for the Elite Campus and spends only what's past it", () => {
  const plan = botSpendPlan({ money: 60, daysLeft: 0.5, openSpots: 0, toFill: 0 });
  assert.equal(plan.reserve, 40);
  assert.equal(plan.spendable, 20);
  close(plan.flush, 0.2);
  assert.equal(plan.mostForOne, 20);
  close(plan.shopChance, 0.05);
});

test("early in the month with 13 spots to fill it isn't flush, spreads its money and shops at its pace", () => {
  const plan = botSpendPlan({ money: 50, daysLeft: 30, openSpots: 13, toFill: 14 });
  assert.equal(plan.reserve, 0);
  assert.equal(plan.spendable, 50);
  assert.equal(plan.flush, 0);
  // 2.5 shares of $50 over 13 spots.
  assert.equal(plan.mostForOne, 9);
  // Twice the 14 signings it needs over 30 days, spread over the day's passes.
  close(plan.shopChance, 28 / 30 / BOT_PASSES_PER_DAY);
});

test("money piling up past what its open spots need makes it pay more for one and shop more often", () => {
  // $120 with 5 open spots (about $40 to fill): $80 spare.
  const plan = botSpendPlan({ money: 120, daysLeft: 15, openSpots: 5, toFill: 5 });
  close(plan.flush, 0.8);
  // As much as it likes, short of the $1 each the other 4 spots need.
  assert.equal(plan.mostForOne, 116);
  close(plan.shopChance, 10 / 15 / BOT_PASSES_PER_DAY + 0.25 * 0.8);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("on the last day with less than $40 it spends nothing and doesn't shop", () => {
  assert.deepEqual(botSpendPlan({ money: 30, daysLeft: 0.3, openSpots: 2, toFill: 2 }), {
    reserve: 40,
    spendable: 0,
    flush: 0,
    mostForOne: 0,
    shopChance: 0,
  });
});

test("a full team with no money left doesn't shop", () => {
  const plan = botSpendPlan({ money: 0, daysLeft: 12, openSpots: 0, toFill: 0 });
  assert.equal(plan.spendable, 0);
  assert.equal(plan.shopChance, 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("days left below zero count as the month's end: it keeps the full $40 back", () => {
  const plan = botSpendPlan({ money: 45, daysLeft: -2, openSpots: 0, toFill: 0 });
  assert.equal(plan.reserve, 40);
  assert.equal(plan.spendable, 5);
});
