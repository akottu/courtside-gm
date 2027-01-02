/**
 * isHeadToHead (src/domain/modes/storedModes.ts): whether a saved game was
 * against another GM (online, async or live), which splits CPU and
 * head-to-head records on the profile.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isHeadToHead } from "@/domain/modes/storedModes";

// ── Happy ────────────────────────────────────────────────────────────

test("async and live online games are head-to-head", () => {
  assert.equal(isHeadToHead({ mode: "pvp_async" }), true);
  assert.equal(isHeadToHead({ mode: "pvp_live" }), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("games against the CPU, in any mode, are not", () => {
  for (const mode of ["standard", "blacktop", "full-gm", "xfactor", "challenge", "franchise"])
    assert.equal(isHeadToHead({ mode }), false, mode);
});

// ── Invalid input ────────────────────────────────────────────────────

test("no mode, an empty one or a differently written one is not head-to-head", () => {
  for (const mode of [null, undefined, "", "PVP_LIVE", "pvp", "pvp_async "])
    assert.equal(isHeadToHead({ mode }), false, String(mode));
  assert.equal(isHeadToHead({}), false);
});
