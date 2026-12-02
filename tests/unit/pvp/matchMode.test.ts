// A match's rated mode (matchMode, src/domain/pvp/pvp.ts): matches from before
// modes have none stored and count as Standard. Invalid input: n/a, it takes only the stored match row.
import assert from "node:assert/strict";
import { test } from "node:test";
import { matchMode } from "@/domain/pvp/pvp";

test("a match's stored mode is its mode", () => {
  assert.equal(matchMode({ mode: "deficit" }), "deficit");
});

test("a match from before modes (null or no mode) is Standard", () => {
  assert.equal(matchMode({ mode: null }), "standard");
  assert.equal(matchMode({}), "standard");
});
