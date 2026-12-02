// Joining a head-to-head match (joinPatch, src/domain/pvp/pvpEngine.ts): the
// guest takes the open seat and the draft is dealt from the match's seed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { joinPatch, MatchRuleError } from "@/domain/pvp/pvpEngine";
import { STARTING_BUDGET } from "@/domain/types";
import { activeMatch, GUEST, HOST, newMatch } from "../../helpers/pvp";

test("a guest joining a waiting match starts it: active, guest recorded, a fresh draft at turn 0 with no bids in", () => {
  const m = newMatch("join-happy");

  const patch = joinPatch(m, GUEST, "Sam");

  assert.equal(patch.status, "active");
  assert.equal(patch.guest_id, GUEST);
  assert.equal(patch.guest_name, "Sam");
  assert.equal(patch.turn, 0);
  assert.equal(patch.host_bid_in, false);
  assert.equal(patch.guest_bid_in, false);
  const s = patch.state!;
  assert.equal(s.phase, "bidding");
  assert.ok(s.currentPlayer, "a player is up for bids");
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET]);
  assert.ok(s.userRoster.every((e) => e === null) && s.cpuRoster.every((e) => e === null), "both rosters empty");
  assert.deepEqual(s.humans, ["user", "cpu"], "both seats are people");
});

test("joining a sealed match deals a draft where nobody waits on a slot choice", () => {
  const m = newMatch("join-sealed", "hall-of-fame", "sealed");

  const patch = joinPatch(m, GUEST, "Sam");

  assert.deepEqual(patch.state!.humans, []);
});

test("the same seed deals the same draft, and a different seed a different one", () => {
  const a = joinPatch(newMatch("join-seed"), GUEST, "Sam").state!;
  const b = joinPatch(newMatch("join-seed"), GUEST, "Sam").state!;
  const c = joinPatch(newMatch("join-seed-other"), GUEST, "Sam").state!;

  assert.deepEqual(a, b);
  const order = (s: typeof a) => [s.currentPlayer!.id, ...s.queue.map((p) => p.id)].join();
  assert.notEqual(order(c), order(a));
});

test("the invited player can join a direct challenge", () => {
  const m = { ...newMatch("join-invitee"), invitee_id: GUEST };

  assert.equal(joinPatch(m, GUEST, "Sam").guest_id, GUEST);
});

test("joining a match that has already started is refused", () => {
  const m = activeMatch("join-started");

  assert.throws(() => joinPatch(m, "someone-else", "Kim"), MatchRuleError);
  assert.throws(() => joinPatch(m, "someone-else", "Kim"), /already started/);
});

test("the host can't join their own match", () => {
  const m = newMatch("join-own");

  assert.throws(() => joinPatch(m, HOST, "Anish"), /can't join your own/);
});

test("a direct challenge refuses anyone but the invited player", () => {
  const m = { ...newMatch("join-wrong-invitee"), invitee_id: "invited-3" };

  assert.throws(() => joinPatch(m, GUEST, "Sam"), /for someone else/);
});

test("a match row read without its seed can't be joined (a server error, not a rule)", () => {
  const m = { ...newMatch("join-no-seed"), seed: undefined };

  assert.throws(
    () => joinPatch(m, GUEST, "Sam"),
    (e: unknown) => e instanceof Error && !(e instanceof MatchRuleError) && /seed/.test(e.message),
  );
});
