/**
 * Action: the mode a saved game was played in, as /admin/activity shows it
 * (savedModeName, ActivityGameRow): the display name for games.mode, or the
 * stored value itself when there's no display name for it.
 *
 * Sad path: none, a lookup with no refusal.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { savedModeName } from "@/domain/site/activityFeed";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a game saved as 'cpu' shows as Standard, and a live 1v1 as '1v1 (live)'", () => {
  assert.equal(savedModeName("cpu"), "Standard");
  assert.equal(savedModeName("pvp_live"), "1v1 (live)");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a mode with no display name (a new or misspelled one) shows as stored, not blank", () => {
  assert.equal(savedModeName("brand-new-mode"), "brand-new-mode");
  assert.equal(savedModeName("CPU"), "CPU");
  assert.equal(savedModeName(""), "");
});
