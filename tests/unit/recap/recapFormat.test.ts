/** recapFormatOf: which game format a saved roster is (Standard, Blacktop, Full GM), from its size. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getDraftRules } from "@/domain/draft/draftRules";
import { recapFormatOf } from "@/domain/recap/recapShared";

test("each format's roster size is read back as that format", () => {
  for (const f of ["standard", "blacktop", "full-gm"] as const) {
    assert.equal(recapFormatOf({ length: getDraftRules(f).rosterSize }), f);
  }
});

test("any other roster size is Standard, including sizes just past Blacktop's and Full GM's", () => {
  for (const length of [2, 4, 7, 12, 14]) assert.equal(recapFormatOf({ length }), "standard", `${length}`);
});

test("an empty roster is Standard", () => {
  assert.equal(recapFormatOf({ length: 0 }), "standard");
});
