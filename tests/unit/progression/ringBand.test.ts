/**
 * Action: how thick a ring's band is round a picture of a size (ringBand, src/domain/progression/ringStyles.ts;
 * components/ui/Avatar pads the picture by it).
 *
 * Sad path: the smallest pictures still get a 3px band, so a ring's look shows. Invalid input: n/a (sizes are the
 * components' own numbers).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ringBand } from "@/domain/progression/ringStyles";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a band grows with the picture, about a tenth of its width", () => {
  assert.deepEqual([44, 64, 76].map(ringBand), [4, 6, 7]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a small picture's band is never under 3px", () => {
  assert.deepEqual([20, 22, 24, 32].map(ringBand), [3, 3, 3, 3]);
});
