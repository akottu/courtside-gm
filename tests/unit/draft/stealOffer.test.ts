// When a Steal draft offers a steal (stealOfferAfter, and advanceAfterReveal
// stopping in "stealing"; src/domain/draft/draft.ts): after the other side
// wins a player at auction, if you have a steal left and an open spot. It's
// free (no money needed); what they paid is lost if you take him. Ties, coin
// flips and other modes never offer one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRound, stealOfferAfter } from "@/domain/draft/draft";
import { bid, freshDraft } from "../../helpers/coreCpu";
import { stealDraft, wonBy } from "../../helpers/steal";
import { withSeed } from "@/domain/rng";

// ── Happy ────────────────────────────────────────────────────────────

test("the CPU wins a player for $8 and you're offered him for nothing", () => {
  const s0 = stealDraft("steal-offer");
  const s = wonBy(s0, "cpu", 8);
  assert.equal(s.phase, "stealing");
  assert.equal(s.pendingSide, "user");
  assert.equal(s.steal?.offer?.player.id, s0.currentPlayer!.id);
  assert.equal(s.steal?.offer?.from, "cpu");
  assert.deepEqual([s.steal?.offer?.paid, s.steal?.offer?.price], [8, 0]);
});

test("the offer is read off the reveal, before the draft moves on", () => {
  const s0 = stealDraft("steal-offer-reveal");
  const revealed = withSeed("r", () => resolveRound(s0, bid(1), bid(5)));
  assert.deepEqual(stealOfferAfter(revealed), { player: s0.currentPlayer, from: "cpu", paid: 5, price: 0 });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("no steals left, no offer: the draft moves to the next player", () => {
  const s0 = stealDraft("steal-none-left");
  const s = wonBy({ ...s0, steal: { ...s0.steal!, left: { user: 0, cpu: 2 } } }, "cpu", 8);
  assert.equal(s.phase, "bidding");
  assert.equal(s.steal?.offer, null);
});

test("a side with $0 left is still offered him: a steal costs nothing", () => {
  const s = wonBy(stealDraft("steal-broke", { userBudget: 0 }), "cpu", 8);
  assert.equal(s.phase, "stealing");
});

test("a full roster can't take him", () => {
  const s0 = stealDraft("steal-full");
  const full = s0.userRoster.map((_, i) => ({
    player: s0.pool[s0.pool.length - 1 - i],
    paid: 1,
    userBid: 1,
    cpuBid: 0,
  }));
  const revealed = withSeed("r", () => resolveRound({ ...s0, userRoster: full }, bid(1), bid(5)));
  assert.equal(stealOfferAfter(revealed), null);
});

test("a tie sends him back to the pool, so there's nothing to steal", () => {
  const revealed = withSeed("r", () => resolveRound(stealDraft("steal-tie"), bid(4), bid(4)));
  assert.equal(stealOfferAfter(revealed), null);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a draft without Steal never offers one", () => {
  const revealed = withSeed("r", () => resolveRound(freshDraft("steal-off"), bid(1), bid(5)));
  assert.equal(stealOfferAfter(revealed), null);
});

test("nothing is offered outside the reveal", () => {
  assert.equal(stealOfferAfter(stealDraft("steal-bidding")), null);
});
