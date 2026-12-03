// Placing a won player in a roster slot in a head-to-head match
// (placePatch, and autoPlacePatch when the placer's clock runs out;
// src/domain/pvp/pvpEngine.ts). Wins are normally slotted automatically, so
// these build the placing state directly.
import assert from "node:assert/strict";
import { test } from "node:test";
import { autoPlacePatch, MatchRuleError, placePatch } from "@/domain/pvp/pvpEngine";
import type { MatchRow } from "@/domain/pvp/pvp";
import type { Side } from "@/domain/types";
import { activeMatch, GUEST, HOST } from "../../helpers/pvp";

/** A match waiting on `side` to slot the player who was up, with slots 1 and 3 offered. */
function placing(seed: string, side: Side = "user"): MatchRow {
  const m = activeMatch(seed);
  const s = m.state!;
  return {
    ...m,
    state: {
      ...s,
      phase: "placing",
      pendingSide: side,
      pendingEntry: { player: s.currentPlayer!, paid: 4, userBid: 4, cpuBid: 2 },
      placementOptions: [1, 3],
    },
  };
}

test("the side placing puts its player in an offered slot, and the draft moves on", () => {
  const m = placing("place-ok");
  const player = m.state!.pendingEntry!.player;

  const patch = placePatch(m, HOST, 3);

  assert.equal(patch.state!.userRoster[3]?.player.id, player.id);
  assert.equal(patch.state!.phase, "bidding");
  assert.equal(patch.state!.pendingEntry, null);
});

test("the guest places into the guest's own roster", () => {
  const m = placing("place-guest", "cpu");

  const patch = placePatch(m, GUEST, 1);

  assert.equal(patch.state!.cpuRoster[1]?.player.id, m.state!.pendingEntry!.player.id);
  assert.equal(patch.state!.userRoster[1], null);
});

test("the opponent can't place the other side's player", () => {
  assert.throws(() => placePatch(placing("place-other"), GUEST, 1), /opponent's pick/);
});

test("nothing can be placed while the draft is bidding", () => {
  assert.throws(() => placePatch(activeMatch("place-bidding"), HOST, 0), /Nothing to place/);
});

test("someone who isn't in the match can't place", () => {
  assert.throws(() => placePatch(placing("place-stranger"), "stranger", 1), /not in this match/);
});

test("a slot that isn't offered, or isn't a whole number, is refused", () => {
  const m = placing("place-bad-slot");

  for (const slot of [0, 2, 99, 1.5, Number.NaN]) {
    assert.throws(() => placePatch(m, HOST, slot), /isn't an option/, `slot ${slot}`);
  }
});

test("out of time to place: the player goes to one of the offered slots for whoever was placing", () => {
  const m = placing("auto-place", "cpu");

  const patch = autoPlacePatch(m);

  const slot = patch.state!.cpuRoster.findIndex((e) => e?.player.id === m.state!.pendingEntry!.player.id);
  assert.ok([1, 3].includes(slot), `placed in slot ${slot}`);
  assert.equal(patch.state!.phase, "bidding");
});

test("auto-placing when nobody is placing is refused", () => {
  assert.throws(() => autoPlacePatch(activeMatch("auto-place-none")), MatchRuleError);
});
