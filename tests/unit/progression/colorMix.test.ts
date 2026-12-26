/**
 * Action: a color part way to another (mix, src/domain/progression/nameColors.ts): a solid's outline tint, on its
 * name and its ring.
 *
 * Sad path: no way along is the first color, all the way the second. Invalid input: n/a (hex colors from the tables).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { mix, outlineTint } from "@/domain/progression/nameColors";

// ── Happy path ────────────────────────────────────────────────────────────────

test("half way from a color to white is each channel half way, rounded, in upper case", () => {
  assert.equal(mix("#EF4444", "#FFFFFF", 0.5), "#F7A2A2");
  assert.equal(mix("#000000", "#ffffff", 0.25), "#404040");
});

test("a solid's outline tint is its color six tenths of the way to white", () => {
  assert.deepEqual([outlineTint("#EF4444"), outlineTint("#38BDF8")], ["#F9B4B4", "#AFE5FC"]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no way along is the first color, all the way is the second", () => {
  assert.deepEqual([mix("#38BDF8", "#FFFFFF", 0), mix("#38BDF8", "#FFFFFF", 1)], ["#38BDF8", "#FFFFFF"]);
});
