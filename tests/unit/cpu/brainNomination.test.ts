// Who the CPU puts up in Nomination: brainNomination (src/domain/cpu/cpuBrain.ts),
// through draft.ts cpuNominationFor. The weaker levels pick quickly; the
// stronger ones play each choice out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { brainNomination } from "@/domain/cpu/cpuBrain";
import { nominatable, startNomination, type DraftState } from "@/domain/draft/draft";
import { freshDraft } from "../../helpers/coreCpu";

const nominating = (seed: string): DraftState => startNomination(freshDraft(seed), "cpu");

// ── Happy ───────────────────────────────────────────────────────────

test("every level names one of the players who can be nominated, as the real player (not its own idea of him)", () => {
  const s = nominating("bn");
  for (const tier of CPU_TIER_IDS) {
    const pick = brainNomination(s, tier);
    assert.ok(
      nominatable(s).some((p) => p === pick),
      tier,
    );
  }
});

test("the same moment always gets the same pick", () => {
  const s = nominating("bn-det");
  assert.equal(brainNomination(s, "legend")?.id, brainNomination(s, "legend")?.id);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a player on hold isn't named while anyone else is left, and with one choice that one is named", () => {
  const s0 = nominating("bn-hold");
  const held = { ...s0, nomination: { ...s0.nomination!, hold: s0.queue.slice(1).map((p) => p.id) } };
  for (const tier of ["rookie", "legend"] as const) assert.equal(brainNomination(held, tier)?.id, s0.queue[0].id, tier);
});

test("with nobody left it names nobody", () => {
  const s = nominating("bn-none");
  for (const tier of ["rookie", "legend"] as const) assert.equal(brainNomination({ ...s, queue: [] }, tier), null);
});

// ── Invalid input ───────────────────────────────────────────────────

test("no level given nominates as a Starter", () => {
  const s = nominating("bn-level");
  assert.equal(brainNomination(s)?.id, brainNomination(s, "starter")?.id);
});
