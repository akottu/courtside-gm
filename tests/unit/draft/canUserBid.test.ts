// Whether the user gets to choose a bid now: canUserBid (src/domain/draft/draft.ts).
// The draft page and draft board show the bid controls only when it's true;
// a broke user auto-bids $0 instead.
// Invalid input: n/a, it takes the draft engine's own state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canUserBid } from "@/domain/draft/draft";
import { freshDraft } from "../../helpers/coreCpu";

test("while bidding with at least $1 the user can bid", () => {
  assert.equal(canUserBid({ ...freshDraft("cub"), userBudget: 1 }), true);
});

test("a broke user can't, and nobody can outside the bidding phase", () => {
  assert.equal(canUserBid({ ...freshDraft("cub-broke"), userBudget: 0 }), false);
  assert.equal(canUserBid({ ...freshDraft("cub-phase"), phase: "revealing" }), false);
});
