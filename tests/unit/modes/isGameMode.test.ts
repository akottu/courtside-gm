/** isGameMode: whether a value (say, from a request body) is a rated head-to-head mode id. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAME_MODES, isGameMode } from "@/domain/modes/modes";

test("every head-to-head mode's id is a game mode", () => {
  for (const m of GAME_MODES) assert.ok(isGameMode(m.id), m.id);
});

test("modes that are rated but not head-to-head (group, CPU-only) and saved-game labels are not game modes", () => {
  for (const id of ["gauntlet", "playoff-run", "second-price", "cpu", "pvp_live"])
    assert.equal(isGameMode(id), false, id);
});

test("a mode id in the wrong case or empty is not a game mode", () => {
  for (const id of ["", "STANDARD", "Blacktop", " standard"]) assert.equal(isGameMode(id), false, JSON.stringify(id));
});

test("values that aren't strings are not game modes", () => {
  for (const v of [null, undefined, 3, {}, ["standard"]]) assert.equal(isGameMode(v), false, String(v));
});
