// What one purchase of a cosmetic gives (purchasePieces, src/domain/progression/lockerSlots.ts): a Premium set's
// piece (its ring, banner or court) gives the set's three pieces at its tier; anything else, a Premium name color
// included, is just itself.
import assert from "node:assert/strict";
import { test } from "node:test";
import { purchasePieces } from "@/domain/progression/lockerSlots";

// ── Happy ────────────────────────────────────────────────────────────

test("any piece of the Inferno set, at tier III, gives the ring, banner and court at tier III", () => {
  const set = ["ring:inferno@3", "header:set-inferno@3", "court:set-inferno@3"];
  for (const id of set) assert.deepEqual(purchasePieces(id), set, id);
});

test("a set whose ring kept an older id (Championship Gold: championship) gives that", () => {
  assert.deepEqual(purchasePieces("court:set-gold"), ["ring:championship", "header:set-gold", "court:set-gold"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a story court, a scene banner, a Premium name color and plain cosmetics that share a set's name are bought alone", () => {
  for (const id of [
    "court:gold",
    "header:sunset@2",
    "header:aurora",
    "ring:rose_gold",
    "color:ATL",
    "color:inferno@3",
    "jersey:1",
  ])
    assert.deepEqual(purchasePieces(id), [id], id);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id that isn't a cosmetic, or a set piece past tier V, is just itself", () => {
  for (const id of ["", "nope", "ring:", "ring:inferno@6", "mode:sealed"])
    assert.deepEqual(purchasePieces(id), [id], id);
});
