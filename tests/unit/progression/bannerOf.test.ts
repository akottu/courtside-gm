/**
 * Action: a banner looked up by its id (bannerOf, src/domain/progression/bannerStyles.ts): a worn style, the prices
 * and the locker read a banner through it.
 *
 * Sad path: a retired banner isn't one. Invalid input: no id, an unknown one, or a name off the object's prototype.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BANNERS, bannerOf } from "@/domain/progression/bannerStyles";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a solid, a team's, a Premium and a kit's banner are found with their kind", () => {
  assert.deepEqual(
    ["SKY", "LAL", "fireice", "kit-fog"].map((id) => bannerOf(id)?.kind),
    ["solid", "team", "premium", "kit"],
  );
  assert.equal(bannerOf("SKY"), BANNERS.SKY);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a retired banner (a Colors band, a set's, a built one, a scene) isn't found", () => {
  for (const id of ["band-red", "set-inferno", "mix-blend.red.purple", "spotlight"])
    assert.equal(bannerOf(id), undefined, id);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("no id, an unknown one, or a name off the prototype isn't a banner", () => {
  for (const id of [undefined, "", "nope", "toString", "constructor", "__proto__"])
    assert.equal(bannerOf(id), undefined);
});
