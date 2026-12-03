import assert from "node:assert/strict";
import { test } from "node:test";
import {
  brokeSide,
  createModeDraft,
  nominate,
  resolveRound,
  settle,
  startNomination,
  type DraftState,
} from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

const POOL = "all-decades";
const fresh = (seed: string): DraftState =>
  withSeed(seed, () => createModeDraft({ category: POOL, pool: drawPool(POOL), difficulty: "starter" }));
const bid = (amount: number) => ({ passed: false as const, amount });
const pass = { passed: true as const };

test("Out of money: only one side broke counts as a broke side", () => {
  assert.equal(brokeSide({ userBudget: 0, cpuBudget: 12 }), "user");
  assert.equal(brokeSide({ userBudget: 9, cpuBudget: 0 }), "cpu");
  assert.equal(brokeSide({ userBudget: 0, cpuBudget: 0 }), null, "both broke: nobody has the say");
  assert.equal(brokeSide({ userBudget: 3, cpuBudget: 3 }), null);
});

test("Out of money: a $0 tie goes to the side with money, with no coin flip and no re-queue", () => {
  const s = { ...fresh("broke-tie"), userBudget: 0 };
  const after = withSeed("broke-tie-r", () => resolveRound(s, bid(0), bid(0)));
  assert.equal(after.reveal?.winner, "cpu");
  assert.equal(after.reveal?.tie, false);
  assert.equal(after.reveal?.amountPaid, 0);
});

test("Out of money: a player the side with money passes on goes to the broke side", () => {
  const s = { ...fresh("broke-pass"), cpuBudget: 0 };
  const after = withSeed("broke-pass-r", () => resolveRound(s, pass, pass));
  assert.equal(after.reveal?.winner, "cpu", "the broke side can't refuse him");
  assert.equal(after.reveal?.tie, false);
});

test("Out of money: with money on both sides a $0 tie is still a tie", () => {
  const s = fresh("both-paid");
  const after = withSeed("both-paid-r", () => resolveRound(s, bid(0), bid(0)));
  assert.equal(after.reveal?.winner, null);
  assert.equal(after.reveal?.tie, true);
});

test("Out of money: a broke side never nominates; the side with money puts up every player", () => {
  let s = withSeed("broke-nom", () => startNomination(fresh("broke-nom-draft"), "cpu"));
  // The CPU nominates, then the user goes broke winning that player.
  s = nominate(s, "cpu", s.queue[0].id);
  s = withSeed("broke-nom-r", () => settle(resolveRound({ ...s, userBudget: 25 }, bid(25), bid(3))));
  assert.equal(s.userBudget, 0);
  assert.equal(s.phase, "nominating");
  assert.equal(s.nomination!.next, "cpu", "it would be the user's turn, but the user has nothing to spend");
});
