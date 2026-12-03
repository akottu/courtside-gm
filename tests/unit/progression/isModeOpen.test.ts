// Whether a mode is open for a player (isModeOpen,
// src/domain/progression/modeUnlocks.ts), from their statuses. Modes not on the
// ladder (Perfect Team, Higher or Lower) are always open.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isModeOpen, modeItem, modeStatuses } from "@/domain/progression/modeUnlocks";

const NONE = modeStatuses({ saved: {}, rated: {} }, []);

// ── Happy ────────────────────────────────────────────────────────────

test("Standard is open for a new player, and a bought mode for its owner", () => {
  assert.equal(isModeOpen(NONE, "standard"), true);
  assert.equal(isModeOpen(modeStatuses({ saved: {}, rated: {} }, [modeItem("downhill")]), "downhill"), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a ladder mode the player hasn't opened is closed", () => {
  assert.equal(isModeOpen(NONE, "downhill"), false);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a mode that isn't on the ladder is open", () => {
  assert.equal(isModeOpen(NONE, "not-a-mode"), true);
});
