/** teamAbbrev: the short code shown for a franchise on chemistry badges. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { teamAbbrev } from "@/domain/draft/chemistry";

test("a known franchise gets its NBA abbreviation", () => {
  assert.equal(teamAbbrev("Lakers"), "LAL");
  assert.equal(teamAbbrev("SuperSonics/Thunder"), "OKC");
});

test("a franchise with no listed abbreviation gets its first three letters, upper-case", () => {
  assert.equal(teamAbbrev("Stags"), "STA");
});

test("an empty team name gives an empty code", () => {
  assert.equal(teamAbbrev(""), "");
});
