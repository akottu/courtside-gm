/**
 * Action: the mode a saved game was played in, as /admin/activity shows it
 * (savedModeName, ActivityGameRow): every mode by its display name ("Stock
 * Market", like "Tag Team"), modes taken off the list by their old name, and
 * anything else written out, never a raw id.
 *
 * Sad path: none, a lookup with no refusal.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { savedModeName } from "@/domain/site/activityFeed";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a game saved as 'cpu' shows as Standard, and a mode by its name", () => {
  assert.equal(savedModeName("cpu"), "Standard");
  assert.equal(savedModeName("stock-market"), "Stock Market");
  assert.equal(savedModeName("tag-team"), "Tag Team");
});

test("a mode no longer on the New game list keeps its name", () => {
  assert.equal(savedModeName("cut-and-choose"), "You Cut, I Choose");
});

test("a head-to-head game the feed couldn't match to its match shows as Head to Head", () => {
  assert.equal(savedModeName("pvp_async"), "Head to Head");
  assert.equal(savedModeName("pvp_live"), "Head to Head");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a mode with no display name (a new or misspelled one) is written out, not shown as an id or blank", () => {
  assert.equal(savedModeName("brand-new-mode"), "Brand New Mode");
  assert.equal(savedModeName("CPU"), "CPU");
  assert.equal(savedModeName(""), "");
});
