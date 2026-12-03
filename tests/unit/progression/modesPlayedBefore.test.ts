// The modes a player had already played when unlocking came in, kept open for
// them (modesPlayedBefore, src/domain/progression/modeUnlocks.ts): every ladder
// mode after Standard with at least one CPU or rated game.
// Invalid input: games in modes not on the ladder are ignored (below).
import assert from "node:assert/strict";
import { test } from "node:test";
import { modesPlayedBefore } from "@/domain/progression/modeUnlocks";

// ── Happy ────────────────────────────────────────────────────────────

test("a mode with one CPU game or one rated game is kept, in ladder order", () => {
  assert.deepEqual(modesPlayedBefore({ saved: { mystery: 1 }, rated: { "full-gm": 3 } }), ["mystery", "full-gm"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("Standard games keep nothing extra: Standard is free anyway", () => {
  assert.deepEqual(modesPlayedBefore({ saved: { cpu: 9 }, rated: { standard: 9 } }), []);
});

test("a mode with zero games isn't kept", () => {
  assert.deepEqual(modesPlayedBefore({ saved: { blacktop: 0 }, rated: {} }), []);
});

// ── Invalid input ────────────────────────────────────────────────────

test("games in a mode not on the ladder keep nothing", () => {
  assert.deepEqual(modesPlayedBefore({ saved: { "perfect-team": 4 }, rated: { career: 2 } }), []);
});
