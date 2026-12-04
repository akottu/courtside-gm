// When a Steal draft offers a steal (stealOfferAfter, and advanceAfterReveal
// stopping in "stealing"; src/domain/draft/draft.ts): after the other side
// wins a player at auction, if you have a steal left, the money for his price
// + 50% and an open spot. Ties, coin flips and other modes never offer one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRound, stealOfferAfter } from "@/domain/draft/draft";
import { bid, freshDraft } from "../../helpers/coreCpu";
import { stealDraft, wonBy } from "../../helpers/steal";
import { withSeed } from "@/domain/rng";

// ── Happy ────────────────────────────────────────────────────────────

test("the CPU wins a player and you're offered him for his price + 50%", () => {
  const s0 = stealDraft("steal-offer");
  const s = wonBy(s0, "cpu", 8);
  assert.equal(s.phase, "stealing");
  assert.equal(s.pendingSide, "user");
  assert.equal(s.steal?.offer?.player.id, s0.currentPlayer!.id);
  assert.equal(s.steal?.offer?.from, "cpu");
  assert.equal(s.steal?.offer?.price, 12);
});

test("the offer is read off the reveal, before the draft moves on", () => {
  const s0 = stealDraft("steal-offer-reveal");
  const revealed = withSeed("r", () => resolveRound(s0, bid(1), bid(5)));
  assert.deepEqual(stealOfferAfter(revealed), { player: s0.currentPlayer, from: "cpu", price: 8 });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("no steals left, no offer: the draft moves to the next player", () => {
  const s0 = stealDraft("steal-none-left");
  const s = wonBy({ ...s0, steal: { ...s0.steal!, left: { user: 0, cpu: 2 } } }, "cpu", 8);
  assert.equal(s.phase, "bidding");
  assert.equal(s.steal?.offer, null);
});

test("you can't afford his price + 50%, so there's no offer", () => {
  const s = wonBy(stealDraft("steal-broke", { userBudget: 11 }), "cpu", 8);
  assert.equal(s.phase, "bidding");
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
