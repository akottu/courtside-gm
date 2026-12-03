// Who the CPU side puts up in Nomination: cpuNominationFor
// (src/domain/draft/draft.ts), the brain's choice (cpuBrain brainNomination,
// tests/unit/cpu/brainNomination.test.ts). The full play-out is in
// tests/unit/modes/nominationDraft.test.ts.
// Invalid input: n/a, it takes the draft engine's own state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainNomination } from "@/domain/cpu/cpuBrain";
import { cpuNominationFor, nominatable, startNomination } from "@/domain/draft/draft";
import { freshDraft } from "../../helpers/coreCpu";

test("the CPU names a player who can be nominated, the one its brain picks at the draft's own level", () => {
  const s = { ...startNomination(freshDraft("cnf"), "cpu"), difficulty: "rookie" as const };
  const pick = cpuNominationFor(s);
  assert.ok(nominatable(s).some((p) => p.id === pick?.id));
  assert.equal(pick?.id, brainNomination(s, "rookie")?.id);
});

test("with nobody left to nominate it names nobody", () => {
  const s = startNomination(freshDraft("cnf-none"), "cpu");
  assert.equal(cpuNominationFor({ ...s, queue: [] }), null);
});
