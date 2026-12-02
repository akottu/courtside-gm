// In Mystery, money spent on hints can't be bid: a round resolved after
// buying hints (resolveRound, src/domain/draft/draft.ts) caps the bid at
// what's left.
import assert from "node:assert/strict";
import { test } from "node:test";
import { withHints } from "@/domain/cpu/mysteryBrain";
import { resolveRound } from "@/domain/draft/draft";
import { HINT_COSTS } from "@/domain/modes/mystery";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET } from "@/domain/types";
import { mysteryDraft } from "../../helpers/cpu";

test("after $5 of hints, a $25 bid wins the player for the $20 left and leaves $0", () => {
  const s = withHints(mysteryDraft("bid-after-hints"), "user", ["rating", "tier"]);
  const left = STARTING_BUDGET - HINT_COSTS.rating - HINT_COSTS.tier;
  assert.equal(s.userBudget, left);
  const after = withSeed("bid-after-hints:r", () =>
    resolveRound(s, { passed: false, amount: STARTING_BUDGET }, { passed: false, amount: 0 }),
  );
  assert.equal(after.reveal?.winner, "user");
  assert.equal(after.reveal?.amountPaid, left);
  assert.equal(after.userBudget, 0);
});

test("a side that spent its last $3 on the rating bids nothing: a $5 bid from it loses to a $1 bid", () => {
  const s = withHints({ ...mysteryDraft("bid-spent"), cpuBudget: 3 }, "cpu", ["rating"]);
  assert.equal(s.cpuBudget, 0);
  const after = withSeed("bid-spent:r", () =>
    resolveRound(s, { passed: false, amount: 1 }, { passed: false, amount: 5 }),
  );
  assert.equal(after.reveal?.winner, "user");
  assert.equal(after.reveal?.amountPaid, 1);
  assert.equal(after.cpuBudget, 0);
});

// Invalid input for the bid itself (wrong types, negative amounts) belongs to
// the draft engine's own tests; this file covers only how hint spending limits it.
