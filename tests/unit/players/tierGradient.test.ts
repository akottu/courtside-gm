/**
 * Action: a rating tier's metal as a CSS gradient (tierGradient,
 * src/domain/players/tiers.ts), used for card fills and borders
 * (src/components/ui/tierStyle.ts).
 *
 * Invalid input: none. It takes a Tier, and every caller gets one from
 * getTier(), which always returns a real tier (tests/unit/progression/playerTier).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getTier, tierGradient, TIERS } from "@/domain/players/tiers";

/** The color stops of a `linear-gradient(110deg, a, b, …)`, or null if it isn't one. */
function stopsOf(css: string): string[] | null {
  const m = css.match(/^linear-gradient\(110deg, (.+)\)$/);
  return m ? m[1].split(", ") : null;
}

// ── Happy path ────────────────────────────────────────────────────────────────

test("a 99-rated card's gradient runs through every one of its tier's stops, in order", () => {
  const tier = getTier(99);

  assert.deepEqual(stopsOf(tierGradient(tier)), tier.stops);
});

// ── Sad path: tiers that must not look alike ──────────────────────────────────

test("a 40-rated card gets its matte tier's gradient, none of the metals'", () => {
  const matte = getTier(40);
  assert.equal(matte.shine, false, "starting state: 40 is a matte tier");

  const css = tierGradient(matte);

  assert.deepEqual(stopsOf(css), matte.stops);
  for (const metal of TIERS.filter((t) => t.shine)) assert.notEqual(css, tierGradient(metal), metal.name);
});

test("no two tiers share a gradient", () => {
  const gradients = TIERS.map(tierGradient);

  assert.equal(new Set(gradients).size, TIERS.length);
});
