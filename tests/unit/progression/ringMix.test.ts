/**
 * Action: a color part way to another (mix, src/domain/progression/ringStyles.ts): a rope's strands are lit with it.
 *
 * Sad path: no way along is the first color, all the way the second. Invalid input: n/a (hex colors from the tables).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { mix } from "@/domain/progression/ringStyles";

// ── Happy path ────────────────────────────────────────────────────────────────

test("half way from a color to white is each channel half way, rounded, in upper case", () => {
  assert.equal(mix("#EF4444", "#FFFFFF", 0.5), "#F7A2A2");
  assert.equal(mix("#000000", "#ffffff", 0.25), "#404040");
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("no way along is the first color, all the way is the second", () => {
  assert.deepEqual([mix("#38BDF8", "#FFFFFF", 0), mix("#38BDF8", "#FFFFFF", 1)], ["#38BDF8", "#FFFFFF"]);
});
