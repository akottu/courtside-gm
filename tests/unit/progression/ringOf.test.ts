/**
 * Action: a ring looked up by its id (ringOf, src/domain/progression/ringStyles.ts): the prices and the locker read
 * a ring through it.
 *
 * Sad path: a retired ring isn't one. Invalid input: no id, an unknown one, or a name off the object's prototype.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { RINGS, ringOf } from "@/domain/progression/ringStyles";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a solid, a team's, a Premium and a kit's ring are found with their kind", () => {
  assert.deepEqual(
    ["SKY", "LAL", "fireice", "kit-fog"].map((id) => ringOf(id)?.kind),
    ["solid", "team", "premium", "kit"],
  );
  assert.equal(ringOf("SKY"), RINGS.SKY);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a retired ring (a finish, a kept old id, a retired Premium ring) isn't found", () => {
  for (const id of ["red-solid", "cherry", "championship"]) assert.equal(ringOf(id), undefined, id);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no id, an unknown one, or a name off the prototype isn't a ring", () => {
  for (const id of [undefined, "", "nope", "toString", "constructor", "__proto__"]) assert.equal(ringOf(id), undefined);
});
