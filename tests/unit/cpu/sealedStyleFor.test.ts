/**
 * Action: a CPU level's list style in a sealed group mode (sealedStyleFor,
 * src/domain/cpu/cpu): the style that level learned in that mode
 * (SEALED_STRATEGY), judged with its level's eye, priced steadily from
 * All-Star up; the plain style where it learned none.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CPU_LADDER, CPU_TIER_IDS, SEALED_DEFAULT, eyeAt, sealedStyleFor } from "@/domain/cpu/cpu";
import { SEALED_STRATEGY } from "@/domain/cpu/cpuStrategies";

// ── Happy ────────────────────────────────────────────────────────────

test("each level plays its own learned style in each mode, with its own eye", () => {
  for (const mode of ["sealed-list", "read-the-room"] as const)
    for (const tier of CPU_TIER_IDS) {
      const style = sealedStyleFor(mode, tier);
      const learned = SEALED_STRATEGY[mode]?.[tier] ?? SEALED_DEFAULT;
      for (const k of ["star", "role", "scale", "passBelow"] as const)
        assert.equal(style[k], learned[k], `${mode} ${tier} ${k}`);
      assert.equal(style.eye, eyeAt(CPU_LADDER[tier]));
    }
});

test("a Legend judges players better than a Rookie, and prices steadily", () => {
  const legend = sealedStyleFor("sealed-list", "legend");
  const rookie = sealedStyleFor("sealed-list", "rookie");
  assert.ok((legend.eye ?? 0) < (rookie.eye ?? 0));
  assert.equal(legend.steady, true);
  assert.equal(rookie.steady, false);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the eye shrinks level by level, to none at the top", () => {
  const eyes = CPU_TIER_IDS.map((t) => sealedStyleFor("read-the-room", t).eye ?? 0);
  for (let i = 1; i < eyes.length; i++) assert.ok(eyes[i] < eyes[i - 1]);
  assert.equal(eyes[eyes.length - 1], 0);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an old difficulty name plays as the level it stands for", () => {
  assert.deepEqual(sealedStyleFor("read-the-room", "hard"), sealedStyleFor("read-the-room", "superstar"));
});
