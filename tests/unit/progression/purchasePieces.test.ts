// What one purchase of a cosmetic gives (purchasePieces, src/domain/progression/lockerSlots.ts): a Premium set's
// piece gives the set's four pieces at its tier; anything else is just itself.
import assert from "node:assert/strict";
import { test } from "node:test";
import { purchasePieces } from "@/domain/progression/lockerSlots";

// ── Happy ────────────────────────────────────────────────────────────

test("any piece of the Inferno set, at tier III, gives the name color, ring, banner and court at tier III", () => {
  const set = ["color:inferno@3", "ring:inferno@3", "header:set-inferno@3", "court:set-inferno@3"];
  for (const id of set) assert.deepEqual(purchasePieces(id), set, id);
});

test("a set whose name color and ring kept older ids (Championship Gold: GOLD, championship) gives those", () => {
  assert.deepEqual(purchasePieces("court:set-gold"), [
    "color:GOLD",
    "ring:championship",
    "header:set-gold",
    "court:set-gold",
  ]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a story court, a scene banner and plain cosmetics that share a set's name are bought alone", () => {
  for (const id of ["court:gold", "header:sunset@2", "header:aurora", "ring:rose_gold", "color:ATL", "jersey:1"])
    assert.deepEqual(purchasePieces(id), [id], id);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id that isn't a cosmetic, or a set piece past tier V, is just itself", () => {
  for (const id of ["", "nope", "ring:", "ring:inferno@6", "mode:sealed"])
    assert.deepEqual(purchasePieces(id), [id], id);
});
