// Finding a mode on the unlock ladder by its id (modeUnlock,
// src/domain/progression/modeUnlocks.ts). /api/purchase sells only what it
// finds, and requireModeOpen (src/server/modeUnlocks.ts) lets through any id it
// doesn't find, so a wrong match either way sells or opens the wrong mode.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_UNLOCKS, modeUnlock } from "@/domain/progression/modeUnlocks";

// ── Happy ────────────────────────────────────────────────────────────

test("every mode on the ladder is found by its own id, and only that mode", () => {
  for (const m of MODE_UNLOCKS) assert.deepEqual(modeUnlock(m.id), m, m.id);
});

test("The Cut is found by its Play-page id (group-gauntlet), apart from the Gauntlet it follows two steps on", () => {
  const cut = modeUnlock("group-gauntlet");
  const gauntlet = modeUnlock("gauntlet");
  assert.equal(cut?.name, "The Cut");
  assert.equal(gauntlet?.name, "Gauntlet");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("modes that aren't on the ladder (Perfect Team, Higher or Lower) aren't found", () => {
  for (const id of ["perfect-team", "higher-lower"]) assert.equal(modeUnlock(id), undefined, id);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id that only looks like a mode's (other case, spaces, the page path, empty, an object key) isn't found", () => {
  // X-Factor's page is /x-factor; its ladder id is "xfactor".
  for (const id of ["Blacktop", " blacktop", "blacktop ", "x-factor", "", "constructor", "__proto__", "toString"]) {
    assert.equal(modeUnlock(id), undefined, JSON.stringify(id));
  }
});
