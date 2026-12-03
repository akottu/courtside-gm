// How sharp a level is in a mode: sharpnessOf (src/domain/cpu/cpuBrain.ts),
// read from the tuned table (cpuTuning CPU_SKILL); a mode without its own row
// uses the standard game's.
// Invalid input: n/a, the mode and level are typed unions from code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { sharpnessOf, type BrainMode } from "@/domain/cpu/cpuBrain";
import { CPU_SKILL } from "@/domain/cpu/cpuTuning";

test("each mode reads its own row: a Pro is sharper in Sealed List than in the standard game", () => {
  assert.equal(sharpnessOf("sealed-list", "pro"), CPU_SKILL["sealed-list"].pro);
  assert.ok(sharpnessOf("sealed-list", "pro") > sharpnessOf("standard", "pro"));
});

test("a mode with no row of its own plays at the standard game's sharpness, level by level", () => {
  for (const tier of CPU_TIER_IDS) {
    assert.equal(sharpnessOf("mystery-like" as BrainMode, tier), CPU_SKILL.standard[tier], tier);
  }
});
