// Which side is out of money while the other still has some (brokeSide,
// src/domain/draft/draft.ts). A broke side has no say: resolveRound and the
// Nomination turn order lean on this (tests/unit/draft/resolveRoundOutOfMoney,
// tests/unit/draft/nominationOutOfMoney).
import assert from "node:assert/strict";
import { test } from "node:test";
import { brokeSide } from "@/domain/draft/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("the user at $0 against a CPU with money is the broke side", () => {
  assert.equal(brokeSide({ userBudget: 0, cpuBudget: 12 }), "user");
});

test("the CPU at $0 against a user with money is the broke side", () => {
  assert.equal(brokeSide({ userBudget: 9, cpuBudget: 0 }), "cpu");
});

test("$1 left is still money: a side with $1 against a broke one has the say", () => {
  assert.equal(brokeSide({ userBudget: 1, cpuBudget: 0 }), "cpu");
  assert.equal(brokeSide({ userBudget: 0, cpuBudget: 1 }), "user");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("both sides at $0: nobody is the broke side", () => {
  assert.equal(brokeSide({ userBudget: 0, cpuBudget: 0 }), null);
});

test("both sides with money: nobody is the broke side", () => {
  assert.equal(brokeSide({ userBudget: 3, cpuBudget: 3 }), null);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a budget below $0 counts as broke", () => {
  assert.equal(brokeSide({ userBudget: -2, cpuBudget: 5 }), "user");
});
