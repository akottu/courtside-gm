// Each CPU level's learned strategy in a mode (strategyFor, src/domain/cpu/cpuBrain.ts;
// the tables in src/domain/cpu/cpuStrategies, written by scripts/cpu/cpu-tuning-apply.ts),
// and how a strategy moves the CPU's bid (brainBid on a level without look-ahead).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import {
  brainBid,
  DEFAULT_STRATEGY,
  setTestSkill,
  setTestStrategy,
  skillAt,
  strategyFor,
  type BrainMode,
} from "@/domain/cpu/cpuBrain";
import { CPU_STRATEGY } from "@/domain/cpu/cpuStrategies";
import { withSeed } from "@/domain/rng";
import { midDraft } from "../../helpers/coreCpu";

/** A level's bid with a strategy tried on it (sharpness 0.3: the quick bid, no look-ahead, no slop). */
function bidWith(strategy: Parameters<typeof setTestStrategy>[0]): number {
  const s = midDraft("strategy-bid", 1);
  setTestSkill({ ...skillAt(0.3), eye: 0, waste: 0, rush: 0 });
  setTestStrategy(strategy);
  try {
    const a = withSeed("strategy-bid:a", () => brainBid(s, "pro"));
    return a.passed ? -1 : a.amount;
  } finally {
    setTestSkill(null);
    setTestStrategy(null);
  }
}

// ── Happy ───────────────────────────────────────────────────────────

test("every level reads its own learned strategy in each mode that has one", () => {
  for (const [mode, levels] of Object.entries(CPU_STRATEGY))
    for (const tier of CPU_TIER_IDS)
      if (levels[tier]) assert.deepEqual(strategyFor(mode as BrainMode, tier), levels[tier], `${mode} ${tier}`);
});

test("a greedier strategy bids more on the same player, a thriftier one less", () => {
  const plain = bidWith(DEFAULT_STRATEGY);
  assert.ok(plain > 0, `plain bid ${plain}`);
  assert.ok(bidWith({ ...DEFAULT_STRATEGY, greed: 2 }) > plain);
  assert.ok(bidWith({ ...DEFAULT_STRATEGY, greed: 0.4 }) < plain);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a mode with no table plays Standard's strategies, and with none at all the plain one", () => {
  for (const tier of CPU_TIER_IDS)
    assert.deepEqual(
      strategyFor("no-such-mode" as BrainMode, tier),
      CPU_STRATEGY.standard?.[tier] ?? DEFAULT_STRATEGY,
      tier,
    );
});

// ── Invalid input ───────────────────────────────────────────────────

test("a strategy tried in the arena overrides every table until it's cleared", () => {
  const tried = { ...DEFAULT_STRATEGY, greed: 1.7 };
  setTestStrategy(tried);
  try {
    assert.deepEqual(strategyFor("standard", "legend"), tried);
  } finally {
    setTestStrategy(null);
  }
  assert.notDeepEqual(strategyFor("standard", "legend"), tried);
});
