// Starting a CPU draft for an alternative mode: createModeDraft
// (src/domain/draft/draft.ts). The pool comes in already drawn; the mode sets
// the roster rules (slot count), each side's budget, the budget the CPU scales
// its bidding to (economyBudget), and the mode name the CPU plays.
// Sad path: n/a, it builds a draft from options and refuses nothing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createModeDraft } from "@/domain/draft/draft";
import type { DraftRulesId } from "@/domain/draft/draftRules";
import { getPool } from "@/domain/players/pools";
import { STARTING_BUDGET } from "@/domain/types";
import { POOL_ID } from "../../helpers/coreCpu";

const PLAYERS = getPool(POOL_ID).slice(0, 10);
const base = { category: POOL_ID, pool: PLAYERS, difficulty: "pro" as const };

// ── Happy ───────────────────────────────────────────────────────────

test("with no options it's a standard draft: the pool in the order given, $25 a side, five open slots", () => {
  const s = createModeDraft(base);
  assert.deepEqual(
    s.pool.map((p) => p.id),
    PLAYERS.map((p) => p.id),
  );
  assert.equal(s.currentPlayer?.id, PLAYERS[0].id);
  assert.deepEqual(
    s.queue.map((p) => p.id),
    PLAYERS.slice(1).map((p) => p.id),
  );
  assert.deepEqual(
    { user: s.userBudget, cpu: s.cpuBudget, economy: s.economyBudget, rules: s.rules, phase: s.phase },
    { user: STARTING_BUDGET, cpu: STARTING_BUDGET, economy: STARTING_BUDGET, rules: "standard", phase: "bidding" },
  );
  assert.deepEqual([s.userRoster.length, s.cpuRoster.length], [5, 5]);
  assert.ok(s.userRoster.every((e) => e === null) && s.cpuRoster.every((e) => e === null));
  assert.deepEqual([s.difficulty, s.humans, "mode" in s], ["pro", ["user"], false]);
});

test("each mode's rules set the roster size: Full GM 13 slots, Blacktop 3, Package Deal 3 pairs", () => {
  for (const [rules, size] of [
    ["full-gm", 13],
    ["blacktop", 3],
    ["package", 3],
  ] as [DraftRulesId, number][]) {
    const s = createModeDraft({ ...base, rules });
    assert.deepEqual([s.rules, s.userRoster.length, s.cpuRoster.length], [rules, size, size], rules);
  }
});

test("Full GM's $100 budgets: both sides start with them and the CPU scales its bidding to $100", () => {
  const s = createModeDraft({ ...base, rules: "full-gm", userBudget: 100, cpuBudget: 100 });
  assert.deepEqual([s.userBudget, s.cpuBudget, s.economyBudget], [100, 100, 100]);
});

test("Deficit: a CPU that starts $10 short still scales its bidding to the mode's $25", () => {
  const s = createModeDraft({ ...base, cpuBudget: 15, economyBudget: 25, mode: "deficit" });
  assert.deepEqual([s.userBudget, s.cpuBudget, s.economyBudget, s.mode], [STARTING_BUDGET, 15, 25, "deficit"]);
});

// ── Invalid input ───────────────────────────────────────────────────

test("an unknown rules id falls back to the standard five-man draft", () => {
  const s = createModeDraft({ ...base, rules: "no-such-rules" as DraftRulesId });
  assert.deepEqual([s.rules, s.userRoster.length], ["standard", 5]);
});

test("an empty pool starts a draft with nobody up", () => {
  const s = createModeDraft({ ...base, pool: [] });
  assert.deepEqual([s.currentPlayer, s.queue], [null, []]);
});
