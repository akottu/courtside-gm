// Deciding on a steal in a head-to-head Steal match (stealPatch, autoStealPatch
// when the clock runs out, cpuStealFor for a CPU or bot seat;
// src/domain/pvp/pvpEngine.ts): only the side on offer decides, a lapse lets
// him go, and the other side is never asked.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch, autoStealPatch, cpuStealFor, joinPatch, stealPatch } from "@/domain/pvp/pvpEngine";
import type { MatchRow } from "@/domain/pvp/pvp";
import { apply, GUEST, HOST, newMatch } from "../../helpers/pvp";

const BID = (amount: number) => ({ passed: false as const, amount });

/** A Steal match where the guest just won the first player for $6, so the host can take him for nothing. */
function offered(seed: string): MatchRow {
  const m0 = { ...newMatch(seed, "modern-day"), mode: "steal" as const };
  const m = apply(m0, joinPatch(m0, GUEST, "Sam"));
  return apply(m, afterBidPatch(m, BID(1), BID(6)));
}

// ── Happy ────────────────────────────────────────────────────────────

test("a Steal match stops for the host to decide when the guest wins a player", () => {
  const s = offered("steal-match").state!;
  assert.equal(s.phase, "stealing");
  assert.equal(s.pendingSide, "user");
  assert.deepEqual([s.steal?.offer?.paid, s.steal?.offer?.price], [6, 0]);
});

test("the host takes him: he joins the host's roster for nothing, the guest's $6 is gone, and the match moves on", () => {
  const m = offered("steal-match-take");
  const id = m.state!.steal!.offer!.player.id;

  const s = stealPatch(m, HOST, true).state!;

  assert.ok(s.userRoster.some((e) => e?.player.id === id));
  assert.ok(!s.cpuRoster.some((e) => e?.player.id === id));
  assert.equal(s.userBudget, m.state!.userBudget);
  assert.equal(s.cpuBudget, m.state!.cpuBudget);
  assert.equal(s.phase, "bidding");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("out of time, he stays with the guest and the host keeps both steals", () => {
  const m = offered("steal-match-lapse");
  const id = m.state!.steal!.offer!.player.id;

  const s = autoStealPatch(m).state!;

  assert.ok(s.cpuRoster.some((e) => e?.player.id === id));
  assert.equal(s.steal?.left.user, 2);
  assert.equal(s.phase, "bidding");
});

test("a CPU seat steals a star going cheap, and lets a cheap scrub go", () => {
  const m = offered("steal-match-cpu");
  const s = m.state!;
  const byRating = [...s.pool].sort((a, b) => b.rating - a.rating);
  const offering = (player: (typeof byRating)[number], paid: number): MatchRow => ({
    ...m,
    state: { ...s, steal: { ...s.steal!, offer: { player, from: "cpu", paid, price: 0 } } },
  });
  assert.equal(cpuStealFor(offering(byRating[0], 2), "legend"), true);
  assert.equal(cpuStealFor(offering(byRating.at(-1)!, 1), "legend"), false);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("the guest can't decide the host's steal", () => {
  assert.throws(() => stealPatch(offered("steal-match-guest"), GUEST, true), /opponent's call/);
});

test("there's no steal to decide or let lapse while bidding", () => {
  const m0 = { ...newMatch("steal-match-bidding", "modern-day"), mode: "steal" as const };
  const m = apply(m0, joinPatch(m0, GUEST, "Sam"));
  assert.throws(() => stealPatch(m, HOST, true), /no steal on offer/);
  assert.throws(() => autoStealPatch(m), /no steal on offer/);
  assert.equal(cpuStealFor(m), false);
});
