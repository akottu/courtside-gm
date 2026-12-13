// How a ring moves from tier II (ringMotion, src/domain/progression/cosmetics.ts): each Colors finish its own way,
// everything else (teams, Premium, the kits) a spin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FAMILY_OF, ringMotion, RINGS } from "@/domain/progression/cosmetics";

// ── Happy ────────────────────────────────────────────────────────────

test("a Colors ring moves the way its finish does: a solid's light travels, a metallic's sheen sweeps", () => {
  assert.deepEqual(
    ["red-solid", "red-pastel", "ruby", "cherry", "red-split", "red-swirl", "red-faceted", "red-double"].map(
      ringMotion,
    ),
    ["light", "pearl", "ember", "sheen", "spin", "whirl", "glimmer", "twin"],
  );
});

test("a ring kept from before the finishes moves as the slot it fills (Jade is Green Deep)", () => {
  assert.equal(RINGS.jade.label, "Green Deep");
  assert.equal(ringMotion("jade"), "ember");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a team's or a Premium ring spins", () => {
  assert.deepEqual([ringMotion("BOS"), ringMotion("galaxy")], ["spin", "spin"]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an unknown ring, or a name off the prototype, just spins", () => {
  for (const id of ["nope", "", "constructor"]) assert.equal(ringMotion(id), "spin", id);
});

test("every family has the same eight finishes, so every column moves one way", () => {
  const byFamily = new Map<string, string[]>();
  for (const [id, family] of Object.entries(FAMILY_OF.ring))
    byFamily.set(family, [...(byFamily.get(family) ?? []), ringMotion(id)]);
  const first = Array.from(byFamily.values())[0];
  for (const [family, motions] of Array.from(byFamily)) assert.deepEqual(motions, first, family);
  assert.equal(new Set(first).size, 8, "eight finishes, eight different motions");
});
