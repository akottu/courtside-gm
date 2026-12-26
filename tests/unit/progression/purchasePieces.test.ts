// What one purchase of a cosmetic gives (purchasePieces, src/domain/progression/lockerSlots.ts): a Premium set's
// piece at its tier: a set is its court now, so that court alone; anything else, a Premium name color, ring or
// banner included, is just itself.
import assert from "node:assert/strict";
import { test } from "node:test";
import { purchasePieces } from "@/domain/progression/lockerSlots";

// ── Happy ────────────────────────────────────────────────────────────

test("the Inferno set's court at tier III is just that court at tier III", () => {
  assert.deepEqual(purchasePieces("court:set-inferno@3"), ["court:set-inferno@3"]);
});

test("a set whose key isn't its name (Championship Gold: gold) gives its own pieces", () => {
  assert.deepEqual(purchasePieces("court:set-gold"), ["court:set-gold"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a story court, a Premium name color, ring or banner and plain cosmetics that share a set's name are bought alone", () => {
  for (const id of [
    "court:gold",
    "header:sunset@2",
    "header:aurora",
    "ring:inferno@3",
    "ring:citrus",
    "color:ATL",
    "color:inferno@3",
    "jersey:1",
  ])
    assert.deepEqual(purchasePieces(id), [id], id);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id that isn't a cosmetic, or a set piece past tier V, is just itself", () => {
  for (const id of ["", "nope", "ring:", "court:set-inferno@6", "mode:sealed"])
    assert.deepEqual(purchasePieces(id), [id], id);
});
