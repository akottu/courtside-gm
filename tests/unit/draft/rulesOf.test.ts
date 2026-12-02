// A draft state's roster rules: rulesOf (src/domain/draft/draft.ts), a
// one-line wrapper over getDraftRules (tests/unit/draft/getDraftRules.test.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesOf } from "@/domain/draft/draft";
import type { DraftRulesId } from "@/domain/draft/draftRules";

// ── Happy ───────────────────────────────────────────────────────────

test("a draft's rules id gives its rules", () => {
  assert.deepEqual([rulesOf({ rules: "full-gm" }).id, rulesOf({ rules: "full-gm" }).rosterSize], ["full-gm", 13]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a state with no rules (saved before rules existed) plays the standard game", () => {
  assert.equal(rulesOf({}).id, "standard");
});

// ── Invalid input ───────────────────────────────────────────────────

test("a rules id the game doesn't know plays the standard game", () => {
  assert.equal(rulesOf({ rules: "legacy" as DraftRulesId }).id, "standard");
});
