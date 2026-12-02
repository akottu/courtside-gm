/** startingBudgets: each side's budget at the start of a draft, read back from a draft in progress. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMatchDraft, startingBudgets } from "@/domain/modes/modes";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL, STARTING_BUDGET } from "@/domain/types";
import { entry } from "../../helpers/draft";

const fresh = () => withSeed("budgets", () => createMatchDraft("standard", DEFAULT_POOL));

test("a fresh draft's starting budgets are its current budgets", () => {
  assert.deepEqual(startingBudgets(fresh()), { user: STARTING_BUDGET, cpu: STARTING_BUDGET });
});

test("what each side paid for its players is counted back to its own budget", () => {
  const d = fresh();
  const spent = {
    ...d,
    // What each side paid, not what it bid, is what left its budget.
    userRoster: [{ ...entry(d.pool[0], 7), userBid: 9 }, null, null, null, null],
    cpuRoster: [entry(d.pool[1], 2), entry(d.pool[2], 3), null, null, null],
    userBudget: d.userBudget - 7,
    cpuBudget: d.cpuBudget - 5,
  };
  assert.deepEqual(startingBudgets(spent), { user: STARTING_BUDGET, cpu: STARTING_BUDGET });
});

test("a player won for $0 adds nothing back", () => {
  const d = fresh();
  assert.deepEqual(startingBudgets({ ...d, userRoster: [entry(d.pool[0], 0), null, null, null, null] }), {
    user: STARTING_BUDGET,
    cpu: STARTING_BUDGET,
  });
});
