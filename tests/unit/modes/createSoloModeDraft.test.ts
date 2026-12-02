/** createSoloModeDraft: a mode's head-to-head setup, played against the CPU at a chosen level. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMatchDraft, createSoloModeDraft } from "@/domain/modes/modes";
import { TRAITS } from "@/domain/modes/xfactor";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL } from "@/domain/types";

test("a solo draft is the match draft for the same seed, with the CPU at the chosen level and one human", () => {
  const solo = withSeed("solo", () => createSoloModeDraft("blacktop", DEFAULT_POOL, "pro"));
  const match = withSeed("solo", () => createMatchDraft("blacktop", DEFAULT_POOL));
  assert.equal(solo.difficulty, "pro");
  assert.deepEqual(solo.humans, ["user"]);
  assert.deepEqual(solo.pool, match.pool);
  assert.equal(solo.userBudget, match.userBudget);
});

test("the xfactor flag deals traits on a mode that has none of its own", () => {
  const d = withSeed("solo-xf", () => createSoloModeDraft("standard", DEFAULT_POOL, "starter", true));
  assert.ok(d.xfactor && d.pool.every((p) => d.xfactor!.traits[p.id]));
});

test("with X-Factor, every pool player is dealt a known trait, firing 10% to 50% of games in steps of 5", () => {
  for (let k = 0; k < 20; k++) {
    const d = withSeed(`xf-deal-${k}`, () => createSoloModeDraft("standard", "all-decades", "starter", true));
    for (const p of d.pool) {
      const t = d.xfactor!.traits[p.id];
      assert.ok(t, `player ${p.id} has a trait`);
      assert.ok(
        TRAITS.some((x) => x.id === t.id),
        t.id,
      );
      assert.ok(t.chance >= 10 && t.chance <= 50 && t.chance % 5 === 0, `chance ${t.chance}`);
    }
  }
});

test("without the flag a Standard solo draft has no traits", () => {
  const d = withSeed("solo-plain", () => createSoloModeDraft("standard", DEFAULT_POOL, "starter"));
  assert.equal(d.xfactor, undefined);
});

test("an unknown pool id gives an empty pool", () => {
  const d = withSeed("solo-bad", () => createSoloModeDraft("blacktop", "no-such-pool", "pro"));
  assert.deepEqual(d.pool, []);
});
