// Pick Auction (src/domain/modes/pickAuction.ts; the rounds and picks in src/domain/draft/draft.ts):
// both GMs blind-bid for the next pick; the higher bid pays and chooses anyone left. A tie goes to
// the side with the edge, which then passes to the other; a pass bids $0. Once a roster is full the
// rest of the board goes to the other side.
import assert from "node:assert/strict";
import { test } from "node:test";
import { flipPerspective, nominate, resolveRound, settle, type DraftState } from "@/domain/draft/draft";
import { isPickAuction, startPickAuction } from "@/domain/modes/pickAuction";
import { bid, freshDraft, PASS } from "../../helpers/coreCpu";
import type { Side } from "@/domain/types";

const auction = (seed: string, edge: Side = "user", extra: Partial<DraftState> = {}): DraftState =>
  startPickAuction({ ...freshDraft(seed), ...extra }, edge);
const best = (s: DraftState) => [...s.queue].sort((a, b) => b.rating - a.rating)[0];
const has = (roster: DraftState["userRoster"], id: number) => roster.find((e) => e?.player.id === id);

// ── Happy ───────────────────────────────────────────────────────────

test("a fresh Pick Auction bids for pick 1 with nobody up and all ten on the board", () => {
  const s = auction("pa-fresh");
  assert.equal(isPickAuction(s), true);
  assert.equal(s.phase, "bidding");
  assert.equal(s.currentPlayer, null);
  assert.equal(s.queue.length, 10);
  assert.deepEqual(s.pick, { edge: "user", won: null });
});

test("the higher bid wins the pick and pays it; the loser pays nothing; the winner chooses next", () => {
  const s = auction("pa-win");
  const won = resolveRound(s, bid(3), bid(7));
  assert.equal(won.phase, "nominating");
  assert.equal(won.nomination?.next, "cpu");
  assert.deepEqual(
    [won.userBudget, won.cpuBudget, won.pick?.won?.price, won.pick?.won?.tie],
    [s.userBudget, s.cpuBudget - 7, 7, false],
  );
});

test("the winner takes anyone on the board at his bid; it's logged, and pick 2 goes up", () => {
  const s = resolveRound(auction("pa-pick"), bid(6), bid(2));
  const star = best(s);
  const next = settle(nominate(s, "user", star.id));
  assert.equal(has(next.userRoster, star.id)?.paid, 6);
  assert.ok(!next.queue.some((p) => p.id === star.id));
  const h = next.history.at(-1)!;
  assert.deepEqual([h.player.id, h.winner, h.amountPaid, h.userBid, h.cpuBid], [star.id, "user", 6, 6, 2]);
  assert.equal(next.phase, "bidding");
  assert.equal(next.pick?.won, null);
});

test("a tie goes to the edge, which then passes to the other side", () => {
  const s = auction("pa-tie", "cpu");
  const won = resolveRound(s, bid(4), bid(4));
  assert.deepEqual(
    [won.nomination?.next, won.cpuBudget, won.pick?.won?.tie, won.pick?.edge],
    ["cpu", 21, true, "user"],
  );
  const after = settle(nominate(won, "cpu", best(won).id));
  assert.equal(after.history.at(-1)?.pickTie, true);
  // Next tie: the user's edge now.
  assert.equal(resolveRound(after, bid(1), bid(1)).nomination?.next, "user");
});

test("once a roster is full, the rest of the board goes to the other side for nothing", () => {
  let s = auction("pa-fill");
  for (let i = 0; i < 5; i++) {
    s = resolveRound(s, bid(1), bid(0));
    s = settle(nominate(s, "user", best(s).id));
  }
  // settle plays the free transfers through.
  assert.equal(s.phase, "done");
  assert.equal(s.cpuRoster.filter(Boolean).length, 5);
  assert.ok(s.cpuRoster.every((e) => e?.paid === 0));
  assert.equal(s.userBudget, 25 - 5);
});

test("seen from the other side, the edge and the round just won swap sides", () => {
  const s = resolveRound(auction("pa-flip", "user"), bid(2), bid(5));
  const f = flipPerspective(s);
  assert.deepEqual(f.pick, {
    edge: "cpu",
    won: { side: "user", price: 5, userBid: 5, cpuBid: 2, userPassed: false, cpuPassed: false, tie: false },
  });
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a pass bids $0: against any bid it loses the pick, against a pass the edge takes it at $0", () => {
  const s = auction("pa-pass", "cpu");
  assert.equal(resolveRound(s, PASS, bid(1)).nomination?.next, "cpu");
  const both = resolveRound(s, PASS, PASS);
  assert.deepEqual([both.nomination?.next, both.pick?.won?.price], ["cpu", 0]);
});

test("the side that lost the round can't pick", () => {
  const s = resolveRound(auction("pa-wrong"), bid(1), bid(9));
  assert.equal(nominate(s, "user", best(s).id), s);
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a bid past your money counts as all you have; a pick of someone not on the board is ignored", () => {
  const s = auction("pa-invalid");
  const won = resolveRound(s, bid(99), bid(24));
  assert.deepEqual([won.nomination?.next, won.userBudget, won.pick?.won?.price], ["user", 0, 25]);
  assert.equal(nominate(won, "user", -1), won);
});
