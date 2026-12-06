// Which mode's CPU plays a draft: cpuModeOf (src/domain/cpu/cpuBrain.ts). Each
// mode has its own level table (cpuTuning), so this decides how sharp a CPU is.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuModeOf } from "@/domain/cpu/cpuBrain";
import type { DraftState } from "@/domain/draft/draft";
import { freshDraft } from "../../helpers/coreCpu";

const s = freshDraft("cmo");

// ── Happy ───────────────────────────────────────────────────────────

test("a named mode the brain knows is played as that mode", () => {
  for (const mode of ["deficit", "falling-price", "sealed-list", "sunk-cost", "open-book"])
    assert.equal(cpuModeOf({ ...s, mode }), mode);
});

test("without a name, the draft's own rules and flags say which mode it is", () => {
  const cases: [Partial<DraftState>, string][] = [
    [{ packages: {} }, "package-deal"],
    [{ rules: "blacktop" }, "blacktop"],
    [{ rules: "full-gm" }, "full-gm"],
    [{ allPay: true }, "sunk-cost"],
    [{ secondPrice: true }, "second-price"],
    [{ downhill: { user: null, cpu: null } }, "downhill"],
    [{ steal: { left: { user: 2, cpu: 2 }, offer: null, last: null } }, "steal"],
    [{ nomination: { next: "cpu", by: null, hold: [] } }, "nomination"],
    [{ xfactor: { traits: {} } }, "xfactor"],
  ];
  for (const [extra, mode] of cases) assert.equal(cpuModeOf({ ...s, ...extra }), mode, JSON.stringify(extra));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a plain draft is the standard game; Mystery's CPUs play their own levels", () => {
  assert.equal(cpuModeOf(s), "standard");
  assert.equal(cpuModeOf({ ...s, mode: "mystery" }), "mystery");
});

// ── Invalid input ───────────────────────────────────────────────────

test("a mode name the brain doesn't know falls back to the draft's rules and flags", () => {
  assert.equal(cpuModeOf({ ...s, mode: "no-such-mode" }), "standard");
  assert.equal(cpuModeOf({ ...s, mode: "no-such-mode", allPay: true }), "sunk-cost");
});
