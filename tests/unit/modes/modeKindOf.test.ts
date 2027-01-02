// A mode's kind by its id (modeKindOf, groupModeKindOf; src/domain/modes/catalog.ts), which colours its name on
// saved games, challenges, the match screen and New game: the catalog's kind, head-to-head for a mode no longer
// listed, and a group game's mode read the way group_matches stores it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupModeKindOf, MODE_CATALOG, modeKindOf } from "@/domain/modes/catalog";

// ── Happy ────────────────────────────────────────────────────────────

test("each kind: a head-to-head mode, a solo run, a puzzle and a group mode", () => {
  assert.equal(modeKindOf("standard"), "1v1");
  assert.equal(modeKindOf("deficit"), "1v1");
  assert.equal(modeKindOf("gauntlet"), "Solo");
  assert.equal(modeKindOf("playoff-run"), "Solo");
  assert.equal(modeKindOf("perfect-team"), "Puzzle");
  assert.equal(modeKindOf("group-gauntlet"), "Group");
  assert.equal(modeKindOf("sealed-list"), "Group");
});

test("every catalog mode reads back its own kind", () => {
  for (const m of MODE_CATALOG) assert.equal(modeKindOf(m.id), m.kind, m.id);
});

test("a group game: The Cut is stored as gauntlet, no mode is Playoff Run, the others by their own id", () => {
  assert.equal(groupModeKindOf("gauntlet"), "Group");
  assert.equal(groupModeKindOf(null), "Solo");
  assert.equal(groupModeKindOf(undefined), "Solo");
  assert.equal(groupModeKindOf("playoff-run"), "Solo");
  assert.equal(groupModeKindOf("read-the-room"), "Group");
  assert.equal(groupModeKindOf("tag-team"), "Group");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a mode no longer in the catalog (Open Book, Mulligan) is head-to-head", () => {
  assert.equal(modeKindOf("open-book"), "1v1");
  assert.equal(modeKindOf("mulligan"), "1v1");
});

// ── Invalid input ────────────────────────────────────────────────────

test("no mode or an unknown one is head-to-head", () => {
  assert.equal(modeKindOf(null), "1v1");
  assert.equal(modeKindOf(undefined), "1v1");
  assert.equal(modeKindOf(""), "1v1");
  assert.equal(modeKindOf("not-a-mode"), "1v1");
  assert.equal(groupModeKindOf("not-a-mode"), "1v1");
});
