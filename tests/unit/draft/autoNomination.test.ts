// Who goes up when a nominator runs out of time: autoNomination
// (src/domain/draft/draft.ts), the best-rated player who can be nominated
// (the match engine's nomination timeout).
// Invalid input: n/a, it takes the draft engine's own state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { autoNomination, startNomination } from "@/domain/draft/draft";
import { freshDraft } from "../../helpers/coreCpu";

test("the best-rated player left is put up", () => {
  const s = startNomination(freshDraft("an"), "user");
  const best = Math.max(...s.queue.map((p) => p.rating));
  assert.equal(autoNomination(s)?.rating, best);
});

test("a player on hold (just went unsold) isn't put up while anyone else is left", () => {
  const s0 = startNomination(freshDraft("an-hold"), "user");
  const top = [...s0.queue].sort((a, b) => b.rating - a.rating)[0];
  const s = { ...s0, nomination: { ...s0.nomination!, hold: [top.id] } };
  assert.notEqual(autoNomination(s)?.id, top.id);
});

test("nobody left, or not a Nomination draft: nobody is put up", () => {
  const s = startNomination(freshDraft("an-none"), "user");
  assert.equal(autoNomination({ ...s, queue: [] }), null);
  assert.equal(autoNomination(freshDraft("an-std")), null);
});
