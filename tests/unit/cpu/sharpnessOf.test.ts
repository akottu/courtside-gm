// How sharp a level is in a mode: sharpnessOf (src/domain/cpu/cpuBrain.ts).
// Every mode plays the same ladder (CPU_LADDER: Rookie hopeless to Legend as
// sharp as the brain gets); what differs by mode is each level's learned
// strategy. A mode with its own row in cpuTuning CPU_SKILL would read that.
// Invalid input: n/a, the mode and level are typed unions from code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_LADDER, CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { sharpnessOf, type BrainMode } from "@/domain/cpu/cpuBrain";
import { CPU_SKILL } from "@/domain/cpu/cpuTuning";

test("every level plays at its place on the ladder, in any mode without its own row", () => {
  for (const mode of ["standard", "steal", "mystery", "luxury-tax"] as BrainMode[])
    for (const tier of CPU_TIER_IDS)
      assert.equal(sharpnessOf(mode, tier), CPU_SKILL[mode]?.[tier] ?? CPU_LADDER[tier], `${mode} ${tier}`);
});

test("the ladder climbs from hopeless to the sharpest, level by level", () => {
  const steps = CPU_TIER_IDS.map((t) => CPU_LADDER[t]);
  assert.equal(steps[0], 0);
  assert.equal(steps[steps.length - 1], 1);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1]);
});
