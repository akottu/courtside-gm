/** Second Price: a bidding round where the winner pays the runner-up's bid instead of their own. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft, resolveRound, type DraftState } from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";

const draft = (secondPrice: boolean): DraftState =>
  withSeed("sp", () => ({
    ...createModeDraft({ category: "modern-day", pool: drawPool("modern-day"), difficulty: "starter" }),
    ...(secondPrice ? { secondPrice: true } : {}),
  }));
const bid = (amount: number) => ({ passed: false as const, amount });
const PASS = { passed: true as const };

test("the winner pays the runner-up's bid", () => {
  const s = resolveRound(draft(true), bid(9), bid(4));
  assert.equal(s.reveal?.winner, "user");
  assert.equal(s.reveal?.amountPaid, 4);
  assert.equal(s.userBudget, STARTING_BUDGET - 4);
  assert.equal(s.cpuBudget, STARTING_BUDGET);
});

test("the CPU winning pays the user's bid", () => {
  const s = resolveRound(draft(true), bid(3), bid(8));
  assert.equal(s.reveal?.winner, "cpu");
  assert.equal(s.cpuBudget, STARTING_BUDGET - 3);
});

test("beating a pass costs $1", () => {
  const s = resolveRound(draft(true), PASS, bid(7));
  assert.equal(s.reveal?.winner, "cpu");
  assert.equal(s.reveal?.amountPaid, 1);
  assert.equal(s.cpuBudget, STARTING_BUDGET - 1);
});

test("beating a pass with a $0 bid costs $0", () => {
  const s = resolveRound(draft(true), bid(0), PASS);
  assert.equal(s.reveal?.winner, "user");
  assert.equal(s.reveal?.amountPaid, 0);
});

test("a tie has no winner: the player goes to the back of the line and nobody pays", () => {
  const s = resolveRound(draft(true), bid(5), bid(5));
  assert.equal(s.reveal?.winner, null);
  assert.equal(s.reveal?.tie, true);
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET]);
});

test("without Second Price the winner pays their own bid", () => {
  const s = resolveRound(draft(false), bid(9), bid(4));
  assert.equal(s.reveal?.amountPaid, 9);
});

test("a bid over the budget counts as the whole budget, and the winner still pays the runner-up's bid", () => {
  const s = resolveRound(draft(true), bid(999), bid(6));
  assert.equal(s.reveal?.userBid, STARTING_BUDGET);
  assert.equal(s.reveal?.amountPaid, 6);
});

test("a negative bid counts as $0", () => {
  const s = resolveRound(draft(true), bid(-5), bid(2));
  assert.equal(s.reveal?.userBid, 0);
  assert.equal(s.reveal?.winner, "cpu");
  assert.equal(s.reveal?.amountPaid, 0);
});
