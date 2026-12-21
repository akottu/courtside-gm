// Give and Take head to head (afterBidPatch in src/domain/pvp/pvpEngine.ts): both GMs bid on each pair, the winner
// gets the better player and the other GM the other one, and five rounds finish the match.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch } from "@/domain/pvp/pvpEngine";
import { giveTakePairOf } from "@/domain/modes/giveAndTake";
import { apply } from "../../helpers/pvp";
import { modeMatch } from "../../helpers/corePvp";

const BID = (amount: number) => ({ passed: false as const, amount });

// ── Happy ───────────────────────────────────────────────────────────

test("a Give and Take match opens on the first pair dealt, both GMs people, one pair at each position", () => {
  const m = modeMatch("gt-h2h", "give-and-take");
  const s = m.state!;
  assert.equal(s.phase, "bidding");
  assert.deepEqual(s.humans, ["user", "cpu"]);
  assert.equal(s.pool.length, 5);
  assert.equal(s.currentPlayer!.id, s.pool[0].id);
  assert.deepEqual(s.pool.map((p) => giveTakePairOf(s, p.id)?.position).sort(), ["C", "PF", "PG", "SF", "SG"]);
});

test("the guest outbids the host: the guest gets the better player and pays, the host the other one free", () => {
  const m0 = modeMatch("gt-h2h-bid", "give-and-take");
  const pair = giveTakePairOf(m0.state!, m0.state!.currentPlayer!.id)!;
  const m = apply(m0, afterBidPatch(m0, BID(2), BID(6)));
  assert.equal(m.state!.cpuRoster[pair.slot]?.player.id, pair.better.id);
  assert.equal(m.state!.userRoster[pair.slot]?.player.id, pair.worse.id);
  assert.deepEqual([m.state!.userBudget, m.state!.cpuBudget], [25, 19]);
  assert.equal(m.state!.phase, "bidding", "straight on to the next pair");
  assert.equal(m.state!.currentPlayer!.id, m0.state!.pool[1].id, "the second pair dealt is up next");
});

test("five rounds of bids finish the match with two full rosters", () => {
  let m = modeMatch("gt-h2h-full", "give-and-take");
  for (let i = 0; i < 5; i++) m = apply(m, afterBidPatch(m, BID(i), BID(5 - i)));
  assert.equal(m.state!.phase, "done");
  assert.ok([...m.state!.userRoster, ...m.state!.cpuRoster].every(Boolean));
});

// ── Sad ─────────────────────────────────────────────────────────────

test("one bid in isn't a round: nothing's settled until both GMs have bid", () => {
  const m0 = modeMatch("gt-h2h-wait", "give-and-take");
  const patch = afterBidPatch(m0, BID(4), null);
  assert.deepEqual(patch, { host_bid_in: true, guest_bid_in: false });
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a bid over a GM's money is held to what they have", () => {
  const m0 = modeMatch("gt-h2h-over", "give-and-take");
  const m = apply(m0, afterBidPatch(m0, BID(500), BID(1)));
  assert.equal(m.state!.userBudget, 0);
});
