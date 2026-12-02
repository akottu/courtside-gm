// Calling a head-to-head match off with no rating change (canCallOff,
// src/domain/pvp/pvp.ts): only when the other side is holding it up and has gone quiet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canCallOff, type MatchRow } from "@/domain/pvp/pvp";
import { activeMatch, GUEST, HOST, HOUR_MS, NOW } from "../../helpers/pvp";

/** The host has bid; the guest owes, with an hour left on their clock. */
function guestOwes(seed: string, over: Partial<MatchRow> = {}): MatchRow {
  return {
    ...activeMatch(seed),
    host_bid_in: true,
    round_deadline: new Date(NOW + HOUR_MS).toISOString(),
    last_move_at: new Date(NOW).toISOString(),
    ...over,
  };
}

test("the host can call it off once the guest has missed a clock", () => {
  assert.equal(canCallOff(guestOwes("calloff-missed", { guest_misses: 1 }), HOST, NOW), true);
});

test("the host can call it off while the CPU is playing for the guest", () => {
  assert.equal(canCallOff(guestOwes("calloff-cpu", { guest_cpu: true }), HOST, NOW), true);
});

test("the host can call it off once the guest's async clock has run out", () => {
  const m = guestOwes("calloff-clock", { round_deadline: new Date(NOW - 1000).toISOString() });

  assert.equal(canCallOff(m, HOST, NOW), true);
});

test("a match from before clocks can be called off after a day without a move, not before", () => {
  const old = (hours: number) =>
    guestOwes(`calloff-old-${hours}`, {
      round_deadline: null,
      last_move_at: new Date(NOW - hours * HOUR_MS).toISOString(),
    });

  assert.equal(canCallOff(old(24), HOST, NOW), true);
  assert.equal(canCallOff(old(23), HOST, NOW), false);
});

test("not while the guest still has time on the clock", () => {
  assert.equal(canCallOff(guestOwes("calloff-time-left"), HOST, NOW), false);
});

test("the player who is late can't call it off", () => {
  assert.equal(canCallOff(guestOwes("calloff-late-one", { guest_misses: 1 }), GUEST, NOW), false);
});

test("not while the caller also owes a move, even if the other side has missed a clock", () => {
  const m = guestOwes("calloff-both-owe", { host_bid_in: false, guest_misses: 1 });

  assert.equal(canCallOff(m, HOST, NOW), false);
});

test("a live match isn't called off just because the shot clock ran out", () => {
  const m = guestOwes("calloff-live", { format: "live", round_deadline: new Date(NOW - 1000).toISOString() });

  assert.equal(canCallOff(m, HOST, NOW), false);
});

test("a finished match, or someone not in it, can't call it off", () => {
  const m = guestOwes("calloff-done", { guest_misses: 1 });

  assert.equal(canCallOff({ ...m, status: "done" }, HOST, NOW), false);
  assert.equal(canCallOff(m, "stranger", NOW), false);
});
