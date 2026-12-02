// Paying for Mystery hints on the player up for bid (withHints, hintsHeld,
// hintSpend in src/domain/cpu/mysteryBrain.ts). The draft engine and the bot
// games call withHints with the CPU's choice (brainHints).
import assert from "node:assert/strict";
import { test } from "node:test";
import { hintSpend, hintsHeld, isMysteryDraft, withHints } from "@/domain/cpu/mysteryBrain";
import type { DraftState } from "@/domain/draft/draft";
import { HINT_COSTS, type HintType } from "@/domain/modes/mystery";
import { STARTING_BUDGET, type Side } from "@/domain/types";
import { mysteryDraft } from "../../helpers/cpu";

const budgetOf = (s: DraftState, side: Side) => (side === "user" ? s.userBudget : s.cpuBudget);
const costOf = (hints: HintType[]) => hints.reduce((t, h) => t + HINT_COSTS[h], 0);

/** The same draft with the next player up (what happens when a round ends). */
const nextPlayerUp = (s: DraftState): DraftState => ({ ...s, currentPlayer: s.queue[0], queue: s.queue.slice(1) });

// ── Happy ───────────────────────────────────────────────────────────

test("buying hints takes their listed cost from the buyer only and records them on the buyer's side", () => {
  const s = mysteryDraft("buy-hints");
  assert.ok(isMysteryDraft(s));
  const hints: HintType[] = ["position", "tier", "rating"];
  for (const side of ["user", "cpu"] as Side[]) {
    const other: Side = side === "user" ? "cpu" : "user";
    const after = withHints(s, side, hints);
    assert.equal(budgetOf(after, side), STARTING_BUDGET - costOf(hints), `${side} pays`);
    assert.equal(budgetOf(after, other), STARTING_BUDGET, `${other} doesn't`);
    assert.deepEqual(hintsHeld(after, side), hints);
    assert.deepEqual(hintsHeld(after, other), []);
    assert.equal(hintSpend(after, side), costOf(hints));
    assert.equal(hintSpend(after, other), 0);
  }
});

test("a second purchase on the same player adds to the hints held on him", () => {
  const s = withHints(mysteryDraft("buy-twice"), "user", ["era"]);
  const after = withHints(s, "user", ["team"]);
  assert.deepEqual(hintsHeld(after, "user"), ["era", "team"]);
  assert.equal(after.userBudget, STARTING_BUDGET - HINT_COSTS.era - HINT_COSTS.team);
});

test("hints bought on the next player replace the last player's, while the draft's hint spending adds up", () => {
  const s = nextPlayerUp(withHints(mysteryDraft("buy-next"), "user", ["era", "team"]));
  const after = withHints(s, "user", ["tier"]);
  assert.deepEqual(hintsHeld(after, "user"), ["tier"]);
  assert.equal(hintSpend(after, "user"), HINT_COSTS.era + HINT_COSTS.team + HINT_COSTS.tier);
  assert.equal(after.userBudget, STARTING_BUDGET - hintSpend(after, "user"));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("when the next player comes up, the hints bought on the last one no longer count as held", () => {
  const s = withHints(mysteryDraft("held-next"), "cpu", ["tier"]);
  assert.deepEqual(hintsHeld(nextPlayerUp(s), "cpu"), []);
});

test("buying no hints, or buying with no player up, changes nothing", () => {
  const s = mysteryDraft("buy-none");
  assert.equal(withHints(s, "user", []), s);
  const noneUp = { ...s, currentPlayer: null };
  assert.equal(withHints(noneUp, "cpu", ["tier"]), noneUp);
});

test("only a Mystery draft counts as one: other modes and a draft with no mode don't", () => {
  const s = mysteryDraft("buy-other");
  for (const mode of ["sealed-list", "deficit", undefined])
    assert.equal(isMysteryDraft({ ...s, mode }), false, String(mode));
});

// ── Invalid input ───────────────────────────────────────────────────

test(
  "a hint already held on this player isn't charged again",
  { todo: "violations.md: Small mode and helper issues (withHints doesn't check budget or duplicates)" },
  () => {
    const s = withHints(mysteryDraft("buy-dup"), "user", ["tier"]);
    const again = withHints(s, "user", ["tier"]);
    assert.equal(again.userBudget, s.userBudget);
    assert.deepEqual(hintsHeld(again, "user"), ["tier"]);
  },
);

test(
  "hints costing more than the buyer has left aren't bought",
  { todo: "violations.md: Small mode and helper issues (withHints doesn't check budget or duplicates)" },
  () => {
    const s = { ...mysteryDraft("buy-broke"), cpuBudget: 2 };
    const after = withHints(s, "cpu", ["rating"]);
    assert.equal(after.cpuBudget, 2);
    assert.deepEqual(hintsHeld(after, "cpu"), []);
  },
);
