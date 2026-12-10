// The mode a bot plays when asked for one (openModeFor,
// src/domain/progression/modeUnlocks.ts): the one asked for if the bot has it
// open, otherwise the nearest open mode before it on the ladder.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_UNLOCK_GAMES, modeItem, modeStatuses, openModeFor } from "@/domain/progression/modeUnlocks";

const NONE = modeStatuses({ saved: {}, rated: {} }, []);
/** Played their way to the first Heads up modes and bought them. */
const AFTER_STANDARD = modeStatuses({ saved: { cpu: MODE_UNLOCK_GAMES }, rated: {} }, [
  modeItem("blacktop"),
  modeItem("mystery"),
  modeItem("deficit"),
]);

// ── Happy ────────────────────────────────────────────────────────────

test("an open mode is played as asked", () => {
  assert.equal(openModeFor(AFTER_STANDARD, "blacktop"), "blacktop");
});

test("a closed mode falls back down its own branch to the nearest open one", () => {
  // Downhill ← Falling Price ← Sunk Cost ← Deficit (open).
  assert.equal(openModeFor(AFTER_STANDARD, "downhill"), "deficit");
});

test("an owned mode partway up a branch is where the fall-back stops", () => {
  const s = modeStatuses({ saved: {}, rated: {} }, [modeItem("sunk-cost")]);
  assert.equal(openModeFor(s, "downhill"), "sunk-cost");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("with only Standard open, any mode falls back to Standard", () => {
  assert.equal(openModeFor(NONE, "xfactor"), "standard");
});

test("on sale isn't open: five Standard games alone still play Standard", () => {
  const played = modeStatuses({ saved: { cpu: MODE_UNLOCK_GAMES }, rated: {} }, []);
  assert.equal(openModeFor(played, "blacktop"), "standard");
});

// ── Invalid input ────────────────────────────────────────────────────

test("a mode not on the ladder is played as asked (unknown modes are open)", () => {
  assert.equal(openModeFor(NONE, "perfect-team"), "perfect-team");
});
