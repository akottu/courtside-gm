// The user's bid in the CPU game: submitUserAction (src/domain/draft/draft.ts).
// It asks the CPU for its bid (cpuActionFor) and resolves the round
// (resolveRound); in Mystery the CPU first buys its hints (the play-out in
// tests/unit/cpu/mysteryDraft.test.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuActionFor, resolveRound, submitUserAction } from "@/domain/draft/draft";
import { STARTING_BUDGET } from "@/domain/types";
import { mysteryDraft } from "../../helpers/cpu";
import { bid, freshDraft } from "../../helpers/coreCpu";

// ── Happy ───────────────────────────────────────────────────────────

test("the user's bid is resolved against the CPU's own bid for this moment", () => {
  const s = freshDraft("sua", { difficulty: "rookie" });
  const after = submitUserAction(s, bid(6));
  assert.deepEqual(after, resolveRound(s, bid(6), cpuActionFor(s)));
  assert.equal(after.phase, "revealing");
  assert.equal(after.reveal?.userBid, 6);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("outside the bidding phase, or with nobody up, nothing happens: the same state comes back", () => {
  const revealing = { ...freshDraft("sua-phase"), phase: "revealing" as const };
  assert.equal(submitUserAction(revealing, bid(3)), revealing);
  const none = { ...freshDraft("sua-none"), currentPlayer: null };
  assert.equal(submitUserAction(none, bid(3)), none);
  // Mystery: no hints are bought for the CPU either.
  const mystery = { ...mysteryDraft("sua-mystery", "legend"), phase: "revealing" as const };
  assert.equal(submitUserAction(mystery, bid(3)), mystery);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a bid over what the user has counts as everything the user has", () => {
  const after = submitUserAction(freshDraft("sua-over"), bid(999));
  assert.equal(after.reveal?.userBid, STARTING_BUDGET);
});
