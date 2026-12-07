/**
 * Configuration: every playable mode in the catalog (src/domain/modes/catalog.ts)
 * has its rules written (src/domain/modes/modeRules.ts), so the Rules button
 * on its game screens has something to show.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import { modeRules } from "@/domain/modes/modeRules";

test("every playable catalog mode has at least two rule steps, each with a title and text", () => {
  for (const m of MODE_CATALOG.filter((m) => !m.soon)) {
    const steps = modeRules(m.id);
    assert.ok(steps && steps.length >= 2, `${m.id}: no rules`);
    for (const s of steps) assert.ok(s.title.trim() && s.text.trim(), `${m.id}: an empty step`);
    assert.equal(new Set(steps.map((s) => s.title)).size, steps.length, `${m.id}: two steps share a title`);
  }
});
