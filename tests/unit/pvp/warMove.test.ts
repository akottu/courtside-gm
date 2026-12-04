// Bidding War head-to-head (warPatch, warTimeoutPatch, cpuWarRaises;
// src/domain/pvp/pvpEngine.ts): the match opens an auction for each player,
// the side whose turn it is raises $1 or drops, the clock drops whoever let
// it run out, and a CPU seat raises within its bid on him.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuWarRaises, joinPatch, MatchRuleError, warPatch, warTimeoutPatch } from "@/domain/pvp/pvpEngine";
import { flipPerspective } from "@/domain/draft/draft";
import { sidesOwing, type MatchRow } from "@/domain/pvp/pvp";
import { apply, GUEST, HOST, newMatch } from "../../helpers/pvp";

/** A live Bidding War match the guest just joined: the first player's auction is open, the host to move. */
function war(seed: string): MatchRow {
  const m0 = { ...newMatch(seed, "modern-day", "live"), mode: "bidding-war" as const };
  return apply(m0, joinPatch(m0, GUEST, "Sam"));
}

// ── Happy ────────────────────────────────────────────────────────────

test("joining opens the first player's auction at $0 with the host to move, and no CPU limit in it", () => {
  const w = war("war-h2h-open").state!.war!;
  assert.deepEqual([w.price, w.leader, w.turn, w.cpuLimit], [0, null, "user", 0]);
  assert.deepEqual(sidesOwing(war("war-h2h-open")), ["user"]);
});

test("host raises, guest raises, host drops: the guest has him at $2 and the next auction opens", () => {
  let m = war("war-h2h-play");
  const player = m.state!.currentPlayer!.id;
  m = apply(m, warPatch(m, HOST, true));
  assert.deepEqual([m.state!.war!.price, m.state!.war!.turn], [1, "cpu"]);
  m = apply(m, warPatch(m, GUEST, true));
  m = apply(m, warPatch(m, HOST, false));
  assert.ok(m.state!.cpuRoster.some((e) => e?.player.id === player));
  assert.equal(m.state!.cpuBudget, 23);
  assert.equal(m.turn, 1);
  assert.equal(m.state!.phase, "bidding");
  assert.deepEqual([m.state!.war!.price, m.state!.war!.turn], [0, "cpu"], "the guest opens the next one");
});

test("the guest sees the auction from their side", () => {
  const m = apply(war("war-h2h-flip"), warPatch(war("war-h2h-flip"), HOST, true));
  const seen = flipPerspective(m.state!).war!;
  assert.deepEqual([seen.leader, seen.turn], ["cpu", "user"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("run out of time on your turn and you drop: the other side can take him for $1", () => {
  let m = war("war-h2h-clock");
  m = apply(m, warTimeoutPatch(m));
  assert.deepEqual([m.state!.war!.out.user, m.state!.war!.turn], [true, "cpu"]);
  m = apply(m, warPatch(m, GUEST, true));
  assert.equal(m.state!.history.at(-1)?.amountPaid, 1);
});

test("a CPU seat raises a star going for $1, and won't chase a scrub past his worth", () => {
  const m = war("war-h2h-cpu");
  const s = m.state!;
  const byRating = [...s.pool].sort((a, b) => b.rating - a.rating);
  const up = (player: (typeof byRating)[number], price: number): MatchRow => ({
    ...m,
    state: { ...s, currentPlayer: player, war: { ...s.war!, price, leader: "cpu" } },
  });
  assert.equal(cpuWarRaises(up(byRating[0], 0), "legend"), true);
  assert.equal(cpuWarRaises(up(byRating.at(-1)!, 20), "legend"), false);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("out of turn, out of money, or outside an auction is refused", () => {
  const m = war("war-h2h-refuse");
  assert.throws(() => warPatch(m, GUEST, true), /opponent's turn/);
  assert.throws(() => warPatch(m, "someone-else", true), /not in this match/);
  const broke = { ...m, state: { ...m.state!, userBudget: 0 } };
  assert.throws(() => warPatch(broke, HOST, true), /can't afford/);
  const other = { ...m, mode: "standard" as const };
  assert.throws(() => warPatch(other, HOST, true), MatchRuleError);
  const revealing = { ...m, state: { ...m.state!, phase: "revealing" as const } };
  assert.throws(() => warTimeoutPatch(revealing), /Nobody's up/);
});
