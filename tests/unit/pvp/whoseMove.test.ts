// Whose move it is in a head-to-head match (sidesOwing and isMyMove, src/domain/pvp/pvp.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch } from "@/domain/pvp/pvpEngine";
import { isMyMove, sidesOwing } from "@/domain/pvp/pvp";
import { activeMatch, apply, GUEST, HOST, newMatch } from "../../helpers/pvp";
import { nominationMatch } from "../../helpers/corePvp";

test("at the start of a round both sides owe a bid", () => {
  const m = activeMatch("owe-both");

  assert.deepEqual(sidesOwing(m), ["user", "cpu"]);
  assert.ok(isMyMove(m, HOST) && isMyMove(m, GUEST));
});

test("after the host bids, only the guest owes a move", () => {
  const m = activeMatch("owe-guest");

  const next = apply(m, afterBidPatch(m, { passed: false, amount: 3 }, null));

  assert.deepEqual(sidesOwing(next), ["cpu"]);
  assert.ok(!isMyMove(next, HOST) && isMyMove(next, GUEST));
});

test("a side with no money left never owes a bid", () => {
  const m = activeMatch("owe-broke");

  const broke = { ...m, state: { ...m.state!, userBudget: 0 } };

  assert.deepEqual(sidesOwing(broke), ["cpu"]);
});

test("while a player is being placed, only the placing side owes a move", () => {
  const m = activeMatch("owe-placing");

  const placing = { ...m, state: { ...m.state!, phase: "placing" as const, pendingSide: "cpu" as const } };

  assert.deepEqual(sidesOwing(placing), ["cpu"]);
});

test("nobody owes a move in a match that is waiting or finished", () => {
  assert.deepEqual(sidesOwing(newMatch("owe-waiting")), []);
  assert.deepEqual(sidesOwing({ ...activeMatch("owe-done"), status: "done" }), []);
});

test("it's never a stranger's move", () => {
  assert.equal(isMyMove(activeMatch("owe-stranger"), "stranger"), false);
});

test("in a Nomination match, only the GM whose turn it is to nominate owes a move", () => {
  const hostFirst = nominationMatch("owe-nominate-host", "user");
  const guestFirst = nominationMatch("owe-nominate-guest", "cpu");

  assert.deepEqual(sidesOwing(hostFirst), ["user"]);
  assert.deepEqual(sidesOwing(guestFirst), ["cpu"]);
  assert.ok(isMyMove(guestFirst, GUEST) && !isMyMove(guestFirst, HOST));
});

test("a match stuck in the nominating phase with no nomination record owes nobody", () => {
  const m = nominationMatch("owe-nominate-none");

  assert.deepEqual(sidesOwing({ ...m, state: { ...m.state!, nomination: undefined } }), []);
});
