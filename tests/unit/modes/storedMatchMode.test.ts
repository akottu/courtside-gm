/**
 * Action: writing a head-to-head match's mode (storedMatchMode in src/domain/modes/storedModes.ts): matches.mode is
 * null for Standard and the mode's id otherwise, so a Standard match can still be found by older queries.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { storedMatchMode } from "@/domain/modes/storedModes";

test("a Standard match stores no mode", () => {
  assert.equal(storedMatchMode("standard"), null);
});

test("any other mode stores its id", () => {
  assert.equal(storedMatchMode("blacktop"), "blacktop");
  assert.equal(storedMatchMode("bidding-war"), "bidding-war");
});

test("an id that only looks like Standard is stored as given", () => {
  assert.equal(storedMatchMode("Standard"), "Standard");
  assert.equal(storedMatchMode(""), "");
});
