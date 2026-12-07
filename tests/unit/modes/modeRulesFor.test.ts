/** Which rules a game screen shows: a group game's mode and a 1v1 draft's mode, mapped to the catalog's. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { draftModeId, groupCatalogMode, modeRules } from "@/domain/modes/modeRules";
import { createModeDraft } from "@/domain/draft/draft";
import { groupRules } from "@/domain/modes/groupRules";

test("a group game reads as its catalog mode: no mode is a Playoff Run, gauntlet is The Cut", () => {
  assert.equal(groupCatalogMode(null), "playoff-run");
  assert.equal(groupCatalogMode("gauntlet"), "group-gauntlet");
  assert.equal(groupCatalogMode("read-the-room"), "read-the-room");
});

test("group modes' rules are the group rules; others come from the mode's own steps", () => {
  assert.deepEqual(modeRules("sealed-list"), groupRules("sealed-list"));
  assert.equal(groupRules("mystery"), null);
  assert.ok(modeRules("mystery")?.some((s) => /hint/i.test(s.text)));
});

test("an unknown or missing mode has no rules (and Object keys don't count)", () => {
  assert.equal(modeRules(undefined), null);
  assert.equal(modeRules("no-such-mode"), null);
  assert.equal(modeRules("toString"), null);
});

test("a draft's mode comes from its mode field when that has rules, else from its rules", () => {
  const base = { category: "modern-day" as const, pool: [], difficulty: "starter" as const };
  assert.equal(draftModeId(createModeDraft({ ...base, mode: "open-book" })), "open-book");
  assert.equal(draftModeId(createModeDraft({ ...base })), "standard");
  assert.equal(draftModeId(createModeDraft({ ...base, mode: "made-up" })), "standard");
});
