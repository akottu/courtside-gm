// Each CPU level's learned strategy in a round-by-round group draft
// (groupStrategyFor, src/domain/cpu/groupBrain.ts; GROUP_STRATEGY in
// src/domain/cpu/cpuStrategies), and how one shapes the group bid (classicGroupBid).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { groupInStyle } from "@/domain/cpu/cpuStyles";
import { GROUP_STRATEGY } from "@/domain/cpu/cpuStrategies";
import {
  classicGroupBid,
  DEFAULT_GROUP_STRATEGY,
  groupStrategyFor,
  setTestGroupStrategy,
} from "@/domain/cpu/groupBrain";
import { groupOpenSlots } from "@/domain/pvp/groupDraft";
import { groupStart } from "../../helpers/cpu";

const amount = (a: { passed: boolean; amount: number }) => (a.passed ? 0 : a.amount);

// ── Happy ───────────────────────────────────────────────────────────

test("every level reads its own learned group strategy in each mode that has one", () => {
  for (const [mode, levels] of Object.entries(GROUP_STRATEGY))
    for (const tier of CPU_TIER_IDS) if (levels[tier]) assert.deepEqual(groupStrategyFor(mode, tier), levels[tier]);
});

test("over 20 seeded drafts a greedier strategy bids more in total, a thriftier one less", () => {
  const total = (greed: number) => {
    let sum = 0;
    for (let k = 0; k < 20; k++) {
      const s = groupStart(`gstrat:${k}`, 8);
      sum += amount(classicGroupBid(s, 0, "starter", { ...DEFAULT_GROUP_STRATEGY, greed, cap: 5 }));
    }
    return sum;
  };
  assert.ok(total(2) > total(1));
  assert.ok(total(0.5) < total(1));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("no strategy puts more than its cap's worth of spots into one player before the last spot", () => {
  for (let k = 0; k < 20; k++) {
    const s = groupStart(`gcap:${k}`, 8);
    const a = classicGroupBid(s, 1, "legend", { greed: 2.5, star: 1.5, cap: 1.2 });
    const slots = groupOpenSlots(s, 1);
    assert.ok(amount(a) <= Math.ceil((s.seats[1].budget / slots) * 1.2));
  }
});

// ── Invalid input ───────────────────────────────────────────────────

test("a mode with no table plays the plain strategy inside the level's style; one tried by the learner overrides it until cleared", () => {
  assert.deepEqual(groupStrategyFor("no-such-mode", "legend"), DEFAULT_GROUP_STRATEGY, "the Legend has no bounds");
  assert.deepEqual(groupStrategyFor("no-such-mode", "pro"), groupInStyle("pro", DEFAULT_GROUP_STRATEGY));
  const tried = { greed: 1.3, star: 0.2, cap: 3 };
  setTestGroupStrategy(tried);
  try {
    assert.deepEqual(groupStrategyFor("playoff-run", "pro"), tried);
  } finally {
    setTestGroupStrategy(null);
  }
});
