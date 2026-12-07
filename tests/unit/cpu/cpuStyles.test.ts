// Each CPU level's play style (src/domain/cpu/cpuStyles.ts) and how it bounds
// what the level plays: strategyFor, groupStrategyFor and sealedStyleFor all
// read their tables through it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, sealedStyleFor } from "@/domain/cpu/cpu";
import { DEFAULT_STRATEGY, strategyFor, type BrainMode } from "@/domain/cpu/cpuBrain";
import { CPU_STRATEGY } from "@/domain/cpu/cpuStrategies";
import { CPU_STYLES, draftInStyle, groupInStyle, sealedInStyle } from "@/domain/cpu/cpuStyles";
import { groupStrategyFor } from "@/domain/cpu/groupBrain";

const inside = (x: number, range: readonly [number, number] | undefined, label: string) => {
  if (range) assert.ok(x >= range[0] && x <= range[1], `${label}: ${x} outside ${range[0]}–${range[1]}`);
};

// ── Happy ───────────────────────────────────────────────────────────

test("every level has its own style, and only the top three read their opponent, more the higher they are", () => {
  const names = CPU_TIER_IDS.map((t) => CPU_STYLES[t].name);
  assert.equal(new Set(names).size, names.length);
  const adapt = CPU_TIER_IDS.map((t) => CPU_STYLES[t].adapt);
  assert.deepEqual(adapt.slice(0, 4), [0, 0, 0, 0]);
  assert.ok(adapt[4] > 0 && adapt[4] < adapt[5] && adapt[5] < adapt[6], `${adapt}`);
});

test("in every head-to-head mode each level plays inside its style", () => {
  for (const mode of Object.keys(CPU_STRATEGY))
    for (const tier of CPU_TIER_IDS) {
      const s = strategyFor(mode as BrainMode, tier);
      const b = CPU_STYLES[tier].draft;
      inside(s.star, b.star, `${mode} ${tier} star`);
      inside(s.pace, b.pace, `${mode} ${tier} pace`);
      inside(s.greed, b.greed, `${mode} ${tier} greed`);
      if (b.plan !== undefined) assert.equal(s.plan, b.plan, `${mode} ${tier} plan`);
    }
});

test("the Rookie chases names and the Deep bench spreads out: their star leanings never overlap", () => {
  for (const mode of Object.keys(CPU_STRATEGY))
    assert.ok(strategyFor(mode as BrainMode, "rookie").star > strategyFor(mode as BrainMode, "superstar").star, mode);
});

test("group drafts and sealed lists keep each level inside its style too", () => {
  for (const tier of CPU_TIER_IDS) {
    const g = groupStrategyFor("playoff-run", tier);
    inside(g.star, CPU_STYLES[tier].group.star, `group ${tier} star`);
    inside(g.greed, CPU_STYLES[tier].group.greed, `group ${tier} greed`);
    const s = sealedStyleFor("read-the-room", tier);
    inside(s.star, CPU_STYLES[tier].sealed.star, `sealed ${tier} star`);
    inside(s.scale ?? 1, CPU_STYLES[tier].sealed.scale, `sealed ${tier} scale`);
  }
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a strategy already inside a style comes back unchanged", () => {
  const legend = { ...DEFAULT_STRATEGY, star: 0.3, greed: 1.4 };
  assert.deepEqual(draftInStyle("legend", legend), legend, "the Legend has no bounds");
  const pro = { ...DEFAULT_STRATEGY, pace: -1, greed: 0.8 };
  assert.deepEqual(draftInStyle("pro", pro), pro);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a strategy outside a style is moved to its nearest edge", () => {
  const wild = { ...DEFAULT_STRATEGY, star: -3, pace: 3, greed: 9, plan: false };
  assert.deepEqual(draftInStyle("all-star", wild), { ...wild, star: 0.9, plan: true });
  assert.deepEqual(draftInStyle("pro", wild), { ...wild, pace: -0.7, greed: 1 });
  assert.deepEqual(groupInStyle("pro", { star: 0, greed: 3, cap: 4 }), { star: 0, greed: 1, cap: 2 });
  assert.deepEqual(sealedInStyle("all-star", { star: 1, role: 2, scale: 1, passBelow: 8 }), {
    star: 1.5,
    role: 0.6,
    scale: 1,
    passBelow: 8,
  });
});
