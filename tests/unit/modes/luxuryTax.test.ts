// Luxury Tax's rules (luxuryTax, nextDollarTax, spentOn, luxuryTaxes,
// luxuryView; src/domain/modes/luxuryTax.ts): no tax up to the $25 soft cap,
// then 0.25 × (1.2^dollars over − 1) off the team score; the CPU bids from
// what's left under the cap plus its level's reach, never past its money.
import { luxuryReachOf, skillAt, strategyFor } from "@/domain/cpu/cpuBrain";
import { CPU_LADDER, CPU_TIER_IDS } from "@/domain/cpu/cpu";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LUX_REACH_LOOSEST,
  LUX_REACH_SHARPEST,
  LUX_HARD_CAP,
  LUX_SOFT_CAP,
  luxuryTax,
  luxuryTaxes,
  luxuryView,
  nextDollarTax,
  spentOn,
} from "@/domain/modes/luxuryTax";
import { entry, madeUpPlayer } from "../../helpers/draft";
import { freshDraft } from "../../helpers/coreCpu";
import { cpuActionFor } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";

const paid = (...amounts: number[]) => amounts.map((a) => entry(madeUpPlayer(85, ["SF"]), a));

// ── Happy ────────────────────────────────────────────────────────────

test("no tax up to the soft cap; past it the tax grows faster with every dollar", () => {
  assert.deepEqual([0, 20, LUX_SOFT_CAP].map(luxuryTax), [0, 0, 0]);
  assert.deepEqual([27, 30, 35, 40, 45, LUX_HARD_CAP].map(luxuryTax), [0.1, 0.4, 1.3, 3.6, 9.3, 23.6]);
  // Each dollar costs more than the one before.
  for (let s = LUX_SOFT_CAP + 2; s < LUX_HARD_CAP; s++) assert.ok(nextDollarTax(s) >= nextDollarTax(s - 1), `${s}`);
});

test("each side's tax comes from what its roster cost", () => {
  const s = { userRoster: [...paid(10, 10, 10), null, null], cpuRoster: [...paid(5, 5), null, null, null] };
  assert.equal(spentOn(s.userRoster), 30);
  assert.deepEqual(luxuryTaxes(s), { user: 0.4, cpu: 0 });
});

test("the CPU sees what's left under the cap plus its level's reach", () => {
  const d = { ...freshDraft("lux-view"), cpuBudget: 40, cpuRoster: [...paid(10), null, null, null, null] };
  assert.equal(luxuryView(d, "cpu", 4).cpuBudget, LUX_SOFT_CAP - 10 + 4);
  assert.ok(luxuryView(d, "cpu", 16).cpuBudget > luxuryView(d, "cpu", 4).cpuBudget);
  // Each level reaches as far as its learned Luxury Tax strategy says (its sharpness's habit if it has none).
  for (const tier of CPU_TIER_IDS)
    assert.equal(luxuryReachOf(tier), strategyFor("luxury-tax", tier).reach ?? skillAt(CPU_LADDER[tier]).reach, tier);
});

test("a Legend CPU never bids past the cap by more than its reach, though it has $50", () => {
  for (let i = 0; i < 20; i++) {
    const d = {
      ...freshDraft(`lux-bid-${i}`, { userBudget: LUX_HARD_CAP, cpuBudget: LUX_HARD_CAP, economyBudget: LUX_SOFT_CAP }),
      luxuryTax: true,
    };
    const a = withSeed(`lux-bid-${i}`, () => cpuActionFor(d, "legend"));
    if (!a.passed) assert.ok(a.amount <= LUX_SOFT_CAP + luxuryReachOf("legend"), `bid ${a.amount}`);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the CPU's view is never more than it really has, nor below zero", () => {
  const broke = { ...freshDraft("lux-broke"), cpuBudget: 3, cpuRoster: [...paid(40), null, null, null, null] };
  assert.equal(luxuryView(broke, "cpu", 4).cpuBudget, 0);
  const rich = { ...freshDraft("lux-rich"), cpuBudget: 2 };
  assert.equal(luxuryView(rich, "cpu", 16).cpuBudget, 2);
});

test("the user side's view changes only the user's money", () => {
  const d = { ...freshDraft("lux-user"), userBudget: LUX_HARD_CAP, cpuBudget: LUX_HARD_CAP };
  const v = luxuryView(d, "user", 4);
  assert.equal(v.cpuBudget, LUX_HARD_CAP);
  assert.equal(v.userBudget, LUX_SOFT_CAP + 4);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an old difficulty name (easy, hard) reaches as its level does, within the loosest and sharpest reach", () => {
  for (const d of ["easy", "medium", "hard"] as const) {
    const r = luxuryReachOf(d);
    assert.ok(r >= LUX_REACH_SHARPEST && r <= LUX_REACH_LOOSEST, `${d}: ${r}`);
  }
});

test("an empty roster spent nothing and pays no tax", () => {
  assert.equal(spentOn([null, null, null, null, null]), 0);
  assert.equal(luxuryTax(-5), 0);
});
