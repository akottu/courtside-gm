// Claiming a win from an opponent who abandoned a head-to-head match
// (canClaimForfeit, src/domain/pvp/pvp.ts): 72 hours without their move.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch } from "@/domain/pvp/pvpEngine";
import { canClaimForfeit, type MatchRow } from "@/domain/pvp/pvp";
import { activeMatch, apply, GUEST, HOST, HOUR_MS, NOW } from "../../helpers/pvp";

/** The host has bid; the guest owes the move, last move `hoursAgo` before NOW. */
function guestOwes(seed: string, hoursAgo: number): MatchRow {
  const m = activeMatch(seed);
  return {
    ...apply(m, afterBidPatch(m, { passed: false, amount: 3 }, null)),
    last_move_at: new Date(NOW - hoursAgo * HOUR_MS).toISOString(),
  };
}

test("after 72 hours waiting on the opponent, the waiting player can claim the win", () => {
  assert.equal(canClaimForfeit(guestOwes("forfeit-72", 72), HOST, NOW), true);
});

test("one minute before 72 hours, nobody can claim yet", () => {
  const m = guestOwes("forfeit-early", 72);

  assert.equal(canClaimForfeit(m, HOST, NOW - 60_000), false);
});

test("the player who owes the move can't claim, however long it's been", () => {
  assert.equal(canClaimForfeit(guestOwes("forfeit-late-one", 200), GUEST, NOW), false);
});

test("when both sides owe a bid, neither can claim", () => {
  const m = { ...activeMatch("forfeit-both"), last_move_at: new Date(NOW - 100 * HOUR_MS).toISOString() };

  assert.equal(canClaimForfeit(m, HOST, NOW), false);
});

test("a finished match, or someone not in it, can't claim", () => {
  const m = guestOwes("forfeit-done", 100);

  assert.equal(canClaimForfeit({ ...m, status: "done" }, HOST, NOW), false);
  assert.equal(canClaimForfeit(m, "stranger", NOW), false);
});
