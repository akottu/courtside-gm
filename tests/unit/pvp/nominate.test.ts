// A player's Nomination move on the server (nominatePatch, src/domain/pvp/pvpEngine.ts):
// the GM whose turn it is puts a player up for bids; anything else is refused
// with the message the match route returns as a 400.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MatchRuleError, nominatePatch } from "@/domain/pvp/pvpEngine";
import { sidesOwing } from "@/domain/pvp/pvp";
import { apply, GUEST, HOST } from "../../helpers/pvp";
import { nominationMatch } from "../../helpers/corePvp";

const refused = (f: () => unknown, message: string) =>
  assert.throws(f, (e: unknown) => e instanceof MatchRuleError && e.message === message);

// ── Happy ───────────────────────────────────────────────────────────

test("the host on turn nominates a player: he's up for bids, out of the queue, and the guest nominates next", () => {
  const m = nominationMatch("nominate-host", "user");
  const pick = m.state!.queue[4];

  const next = apply(m, nominatePatch(m, HOST, pick.id));

  assert.equal(next.state!.phase, "bidding");
  assert.equal(next.state!.currentPlayer!.id, pick.id);
  assert.ok(!next.state!.queue.some((p) => p.id === pick.id));
  assert.deepEqual([next.state!.nomination!.next, next.state!.nomination!.by], ["cpu", "user"]);
  assert.deepEqual(sidesOwing(next), ["user", "cpu"], "both sides now owe a bid");
});

test("the guest on turn nominates from their own seat: the host nominates next", () => {
  const m = nominationMatch("nominate-guest", "cpu");
  const pick = m.state!.queue[0];

  const next = nominatePatch(m, GUEST, pick.id);

  assert.equal(next.state!.currentPlayer!.id, pick.id);
  assert.deepEqual([next.state!.nomination!.next, next.state!.nomination!.by], ["user", "cpu"]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the GM who isn't on turn is refused: it's the other GM's turn", () => {
  const m = nominationMatch("nominate-wrong-turn", "user");

  refused(() => nominatePatch(m, GUEST, m.state!.queue[0].id), "It's the other GM's turn to nominate.");
});

test("nominating while a player is already up for bids is refused: it's not time to nominate", () => {
  const m = nominationMatch("nominate-bidding", "user");
  const bidding = apply(m, nominatePatch(m, HOST, m.state!.queue[0].id));

  refused(() => nominatePatch(bidding, GUEST, bidding.state!.queue[0].id), "It's not time to nominate.");
});

test("nominating in a match that's over is refused", () => {
  const m = { ...nominationMatch("nominate-done", "user"), status: "done" as const };

  refused(() => nominatePatch(m, HOST, m.state!.queue[0].id), "It's not time to nominate.");
});

test("a player who just went unsold is refused while others are left: he can't be nominated right now", () => {
  const m = nominationMatch("nominate-held", "user");
  const held = m.state!.queue[2];
  const withHold = { ...m, state: { ...m.state!, nomination: { ...m.state!.nomination!, hold: [held.id] } } };

  refused(() => nominatePatch(withHold, HOST, held.id), "That player can't be nominated right now.");
});

test("a stranger is refused: they're not in this match", () => {
  const m = nominationMatch("nominate-stranger", "user");

  refused(() => nominatePatch(m, "stranger", m.state!.queue[0].id), "You're not in this match.");
});

// ── Invalid input ───────────────────────────────────────────────────

test("a player id that isn't in the pool, or isn't a number, is refused", () => {
  const m = nominationMatch("nominate-bad-id", "user");

  for (const id of [-1, 999_999_999, Number.NaN, "7" as unknown as number])
    refused(() => nominatePatch(m, HOST, id), "That player can't be nominated right now.");
});

test("a player already drafted can't be nominated again", () => {
  const m = nominationMatch("nominate-drafted", "user");
  const drafted = m.state!.queue[1];
  const s = m.state!;
  const after = { ...m, state: { ...s, queue: s.queue.filter((p) => p.id !== drafted.id) } };

  refused(() => nominatePatch(after, HOST, drafted.id), "That player can't be nominated right now.");
});
