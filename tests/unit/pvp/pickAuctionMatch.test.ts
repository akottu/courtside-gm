// Pick Auction head to head (afterBidPatch, nominatePatch, autoNominatePatch in
// src/domain/pvp/pvpEngine.ts): both bid for the pick, the winner's pick is a whole move (the turn
// moves on), and the other GM can't make it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch, autoNominatePatch, MatchRuleError, nominatePatch } from "@/domain/pvp/pvpEngine";
import { apply, GUEST, HOST } from "../../helpers/pvp";
import { modeMatch } from "../../helpers/corePvp";

const BID = (amount: number) => ({ passed: false as const, amount });

// ── Happy ───────────────────────────────────────────────────────────

test("a Pick Auction match opens on bidding for pick 1, nobody up, the edge to one side", () => {
  const m = modeMatch("pa-h2h", "pick-auction");
  assert.equal(m.state!.phase, "bidding");
  assert.equal(m.state!.currentPlayer, null);
  assert.ok(m.state!.pick && ["user", "cpu"].includes(m.state!.pick.edge));
});

test("the guest outbids the host, picks, and the turn moves on to pick 2", () => {
  let m = modeMatch("pa-h2h-pick", "pick-auction");
  m = apply(m, afterBidPatch(m, BID(2), BID(6)));
  assert.equal(m.state!.phase, "nominating");
  assert.equal(m.state!.nomination?.next, "cpu");
  const turn = m.turn;
  const pid = m.state!.queue[0].id;
  m = apply(m, nominatePatch(m, GUEST, pid));
  assert.ok(m.state!.cpuRoster.some((e) => e?.player.id === pid && e.paid === 6));
  assert.equal(m.state!.phase, "bidding");
  assert.equal(m.turn, turn + 1);
});

test("out of time to pick, the best player on the board is taken for the GM who won the round", () => {
  const m0 = modeMatch("pa-h2h-timeout", "pick-auction");
  const m = apply(m0, afterBidPatch(m0, BID(5), BID(1)));
  const top = [...m.state!.queue].sort((a, b) => b.rating - a.rating)[0];
  assert.ok(autoNominatePatch(m).state!.userRoster.some((e) => e?.player.id === top.id));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the GM who lost the round can't make the pick", () => {
  const m0 = modeMatch("pa-h2h-wrong", "pick-auction");
  const m = apply(m0, afterBidPatch(m0, BID(5), BID(1)));
  assert.throws(
    () => nominatePatch(m, GUEST, m.state!.queue[0].id),
    (e: unknown) => e instanceof MatchRuleError && e.message === "It's the other GM's pick.",
  );
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a pick of a player who isn't on the board is refused", () => {
  const m0 = modeMatch("pa-h2h-bad", "pick-auction");
  const m = apply(m0, afterBidPatch(m0, BID(5), BID(1)));
  assert.throws(
    () => nominatePatch(m, HOST, -1),
    (e: unknown) => e instanceof MatchRuleError && e.message === "That player's not on the board.",
  );
});
