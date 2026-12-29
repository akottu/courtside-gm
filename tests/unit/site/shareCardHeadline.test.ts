// How big a link-preview card's headline is set (src/domain/site/shareCards.ts headlineSize).
import { test } from "node:test";
import assert from "node:assert/strict";
import { headlineSize } from "@/domain/site/shareCards";

// ── Happy ────────────────────────────────────────────────────────────

test("short lines get the full size, lower when a big score sits under them", () => {
  assert.equal(headlineSize(["akottu", "won"], false), 72);
  assert.equal(headlineSize(["akottu", "won"], true), 60);
});

test("the longest line sets the size, and longer lines get smaller", () => {
  const a = headlineSize(["MarketMover99 wants you", "in the draft"], false);
  const b = headlineSize(["averyverylongusername24 wants you", "in the draft"], false);
  assert.ok(b < a, `${b} < ${a}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a very long line bottoms out at 32 instead of shrinking to nothing", () => {
  assert.equal(headlineSize(["x".repeat(200)], false), 32);
});

// ── Invalid input ────────────────────────────────────────────────────

test("empty lines still give a size within the range", () => {
  for (const lines of [[], [""], ["", ""]]) {
    const s = headlineSize(lines, false);
    assert.ok(s >= 32 && s <= 72, `${JSON.stringify(lines)}: ${s}`);
  }
});
