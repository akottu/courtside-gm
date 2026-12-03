// Calling time on the current move (canCallTime, src/domain/pvp/pvp.ts): the
// server's guard before a timeout ("The clock hasn't run out yet.", 400) and
// what bots check before calling time. Live: anyone, once the shot clock is
// out. Async: only the side that isn't late. The clock is the server's (`now`).
import assert from "node:assert/strict";
import { test } from "node:test";
import { canCallTime, type MatchRow } from "@/domain/pvp/pvp";
import { activeMatch, GUEST, HOST, HOUR_MS, NOW } from "../../helpers/pvp";

/** An async match where the host has bid and the guest owes, due at `deadline`. */
function guestOwes(seed: string, deadline: number | null, over: Partial<MatchRow> = {}): MatchRow {
  return {
    ...activeMatch(seed),
    host_bid_in: true,
    round_deadline: deadline === null ? null : new Date(deadline).toISOString(),
    ...over,
  };
}

/** A live match where both sides owe a bid, due at `deadline`. */
const liveBothOwe = (seed: string, deadline: number): MatchRow => ({
  ...activeMatch(seed, "hall-of-fame", "live"),
  round_deadline: new Date(deadline).toISOString(),
});

// ── Happy ───────────────────────────────────────────────────────────

test("async: once the guest's clock has run out, the host may call time", () => {
  assert.equal(canCallTime(guestOwes("calltime-async", NOW - 1000), HOST, NOW), true);
});

test("the clock is out at the deadline itself, not a millisecond later", () => {
  assert.equal(canCallTime(guestOwes("calltime-edge", NOW), HOST, NOW), true);
});

test("live: once the shot clock is out, either player may call time, even one who still owes a bid", () => {
  const m = liveBothOwe("calltime-live", NOW - 1);

  assert.equal(canCallTime(m, HOST, NOW), true);
  assert.equal(canCallTime(m, GUEST, NOW), true);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("while the clock is still running nobody may call time", () => {
  assert.equal(canCallTime(guestOwes("calltime-early", NOW + 1), HOST, NOW), false);
  assert.equal(canCallTime(liveBothOwe("calltime-live-early", NOW + 1), HOST, NOW), false);
});

test("async: the player who is late can't call time on themself", () => {
  assert.equal(canCallTime(guestOwes("calltime-late-one", NOW - HOUR_MS), GUEST, NOW), false);
});

test("async: with both sides late, neither may call time (each could still move)", () => {
  const m = guestOwes("calltime-both-late", NOW - HOUR_MS, { host_bid_in: false });

  assert.equal(canCallTime(m, HOST, NOW), false);
  assert.equal(canCallTime(m, GUEST, NOW), false);
});

test("while a bid is being revealed nobody owes a move: no time to call", () => {
  const m = guestOwes("calltime-nobody", NOW - HOUR_MS);
  const nobody = { ...m, state: { ...m.state!, phase: "revealing" as const } };

  assert.equal(canCallTime(nobody, HOST, NOW), false);
});

test("a finished match, or one with no clock, can't have time called", () => {
  assert.equal(canCallTime({ ...guestOwes("calltime-done", NOW - HOUR_MS), status: "done" }, HOST, NOW), false);
  assert.equal(canCallTime(guestOwes("calltime-no-clock", null), HOST, NOW), false);
});

// ── Invalid input ───────────────────────────────────────────────────

test("someone not in the match, or no user id at all, can't call time", () => {
  const m = liveBothOwe("calltime-stranger", NOW - HOUR_MS);

  assert.equal(canCallTime(m, "stranger", NOW), false);
  assert.equal(canCallTime(m, "", NOW), false);
});
