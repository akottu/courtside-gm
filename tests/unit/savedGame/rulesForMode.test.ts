/**
 * rulesForMode (src/domain/modes/savedGame.ts): which draft rules a saved
 * game's mode was played under, so it can be rebuilt with the right rosters:
 * Blacktop and Full GM have their own, every other mode plays Standard rules.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesForMode } from "@/domain/modes/savedGame";

// ── Happy ────────────────────────────────────────────────────────────

test("Blacktop and Full GM games are rebuilt with their own rules", () => {
  assert.equal(rulesForMode("blacktop"), "blacktop");
  assert.equal(rulesForMode("full-gm"), "full-gm");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("every other mode, CPU or head-to-head, uses Standard rules", () => {
  for (const mode of ["standard", "deficit", "mystery", "xfactor", "sunk-cost", "pvp_async", "challenge"])
    assert.equal(rulesForMode(mode), "standard", mode);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a game saved with no mode, or a differently written one, uses Standard rules", () => {
  assert.equal(rulesForMode(undefined), "standard");
  assert.equal(rulesForMode(""), "standard");
  assert.equal(rulesForMode("Blacktop"), "standard");
});
