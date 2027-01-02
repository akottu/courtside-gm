/**
 * Action: reading a saved game's mode (modeIdOfSave and isCpuGame in src/domain/modes/storedModes.ts): games.mode
 * "cpu" is a Standard game against the CPU; every other value is its mode's own id.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isCpuGame, modeIdOfSave } from "@/domain/modes/storedModes";

// ── Happy ───────────────────────────────────────────────────────────

test('a game saved as "cpu" is a Standard game against the CPU', () => {
  assert.equal(modeIdOfSave("cpu"), "standard");
  assert.equal(isCpuGame({ mode: "cpu" }), true);
});

test("an alternative mode's game is saved by its own id", () => {
  assert.equal(modeIdOfSave("deficit"), "deficit");
  assert.equal(isCpuGame({ mode: "deficit" }), false);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a head-to-head game keeps its stored value (its own mode is in match_mode) and isn't a CPU game", () => {
  assert.equal(modeIdOfSave("pvp_async"), "pvp_async");
  assert.equal(isCpuGame({ mode: "pvp_live" }), false);
});

// ── Invalid input ───────────────────────────────────────────────────

test("no stored mode (old rows) counts as Standard, but not as a CPU game", () => {
  for (const stored of [null, undefined, ""]) assert.equal(modeIdOfSave(stored), "standard");
  assert.equal(isCpuGame({ mode: null }), false);
  assert.equal(isCpuGame({}), false);
});
