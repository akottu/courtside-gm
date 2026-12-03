/**
 * traitDef (src/domain/modes/xfactor.ts): an X-Factor trait's card (name,
 * emoji, buff or nerf, what it does) by id, for the trait chip, the series
 * result and the game rolls.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { TRAITS, traitDef } from "@/domain/modes/xfactor";

// ── Happy ────────────────────────────────────────────────────────────

test("a trait id gives its card", () => {
  assert.deepEqual(traitDef("hot-hand"), {
    id: "hot-hand",
    name: "Hot Hand",
    emoji: "🔥",
    kind: "buff",
    text: "+10 to his rating",
  });
  assert.equal(traitDef("injury-prone")?.kind, "nerf");
});

test("every trait's id finds its own card", () => {
  for (const t of TRAITS) assert.equal(traitDef(t.id), t, t.id);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an id that isn't a trait, a name instead of an id, or the wrong case finds nothing", () => {
  for (const id of ["", "teleport", "Hot Hand", "HOT-HAND", " hot-hand"]) assert.equal(traitDef(id), undefined, id);
});
