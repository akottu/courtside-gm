/**
 * Action: a CPU level's list style in a sealed group mode (sealedStyleFor,
 * src/domain/cpu/cpu): a mix of a beginner's habits and the mode's learned
 * style, further along at each level up.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, SEALED_LEARNED, SEALED_LEVEL_MIX, sealedStyleFor } from "@/domain/cpu/cpu";

const modes = ["sealed-list", "read-the-room"] as const;

// ── Happy ────────────────────────────────────────────────────────────

test("a Legend plays its mode's learned style; a Rookie the beginner's", () => {
  for (const mode of modes) {
    const legend = sealedStyleFor(mode, "legend");
    for (const k of ["star", "role", "scale", "passBelow"] as const)
      assert.ok(Math.abs((legend[k] ?? NaN) - SEALED_LEARNED[mode][k]) < 1e-9, `${mode} ${k}`);
    const rookie = sealedStyleFor(mode, "rookie");
    assert.deepEqual([rookie.star, rookie.role, rookie.scale, rookie.passBelow], [1, 1.3, 1, 8]);
  }
});

test("each level is at least as far along as the one below it, in both modes", () => {
  for (const mode of modes) {
    const mixes = CPU_TIER_IDS.map((t) => SEALED_LEVEL_MIX[mode][t]);
    mixes.forEach((x, i) => assert.ok(i === 0 || x >= mixes[i - 1], `${mode} ${CPU_TIER_IDS[i]}`));
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("only the two lowest levels still buy scrubs", () => {
  assert.equal(sealedStyleFor("sealed-list", "rookie").scrubBid, 3);
  assert.equal(sealedStyleFor("sealed-list", "pro").scrubBid, 2);
  assert.equal(sealedStyleFor("sealed-list", "starter").scrubBid, undefined);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an old difficulty name plays as the level it stands for", () => {
  assert.deepEqual(sealedStyleFor("read-the-room", "hard"), sealedStyleFor("read-the-room", "superstar"));
});
