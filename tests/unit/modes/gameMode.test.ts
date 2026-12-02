/** gameMode: looks up a mode's definition by id, falling back to Standard. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAME_MODES, gameMode } from "@/domain/modes/modes";

test("each mode id finds its own definition", () => {
  for (const m of GAME_MODES) assert.equal(gameMode(m.id), m);
});

test("an unknown id falls back to Standard", () => {
  assert.equal(gameMode("nope").id, "standard");
});

test("an empty, null or missing id falls back to Standard", () => {
  for (const id of ["", null, undefined]) assert.equal(gameMode(id).id, "standard", String(id));
});
