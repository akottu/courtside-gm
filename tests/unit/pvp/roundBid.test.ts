// A bid in a round-by-round head-to-head match (src/domain/pvp/pvpEngine.ts):
// the route checks it with validateBid, then writes afterBidPatch, which waits
// for both bids and then resolves the round.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch, MatchRuleError, validateBid } from "@/domain/pvp/pvpEngine";
import type { MatchRow } from "@/domain/pvp/pvp";
import { CATEGORIES } from "@/domain/players/categories";
import { STARTING_BUDGET } from "@/domain/types";
import {
  activeMatch,
  aggressive,
  allIn,
  apply,
  GUEST,
  HOST,
  newMatch,
  playMatch,
  spentPlusLeft,
  thrifty,
} from "../../helpers/pvp";

const withBudgets = (m: MatchRow, user: number, cpu: number): MatchRow => ({
  ...m,
  state: { ...m.state!, userBudget: user, cpuBudget: cpu },
});

// ── Accepting a bid (validateBid) ─────────────────────────────────

test("a bid within the bidder's own budget is accepted, for that bidder's side", () => {
  const m = withBudgets(activeMatch("bid-ok"), 10, 25);

  assert.equal(validateBid(m, HOST, { passed: false, amount: 10 }), "user");
  assert.equal(validateBid(m, GUEST, { passed: false, amount: 25 }), "cpu");
  assert.equal(validateBid(m, HOST, { passed: true }), "user");
});

test("a second bid from the same side in one round is refused", () => {
  const m = { ...activeMatch("bid-twice"), host_bid_in: true };

  assert.throws(() => validateBid(m, HOST, { passed: false, amount: 1 }), /already bid/);
});

test("a side with no money left can't bid: its $0 is automatic", () => {
  const m = withBudgets(activeMatch("bid-broke"), 0, 25);

  assert.throws(() => validateBid(m, HOST, { passed: false, amount: 0 }), /out of budget/);
});

test("someone who isn't in the match can't bid", () => {
  assert.throws(() => validateBid(activeMatch("bid-stranger"), "stranger", { passed: true }), /not in this match/);
});

test("a match that hasn't started or has finished takes no bids", () => {
  const waiting = newMatch("bid-waiting");
  const done = { ...activeMatch("bid-done"), status: "done" as const };

  assert.throws(() => validateBid(waiting, HOST, { passed: true }), /isn't in progress/);
  assert.throws(() => validateBid(done, HOST, { passed: true }), /isn't in progress/);
});

test("no bids while the draft isn't in its bidding phase", () => {
  const m = activeMatch("bid-placing");
  const placing = { ...m, state: { ...m.state!, phase: "placing" as const } };

  assert.throws(() => validateBid(placing, HOST, { passed: true }), /not time to bid/);
});

test("a sealed-list match refuses round bids", () => {
  const m = activeMatch("bid-sealed", "hall-of-fame", "sealed");

  assert.throws(() => validateBid(m, HOST, { passed: true }), /sealed lists/);
});

test("a bid over the bidder's own budget is refused, even if the other side could afford it", () => {
  const m = withBudgets(activeMatch("bid-over"), 10, 25);

  assert.throws(() => validateBid(m, HOST, { passed: false, amount: 11 }), /whole number from \$0 to \$10/);
  assert.throws(() => validateBid(m, GUEST, { passed: false, amount: STARTING_BUDGET + 1 }), MatchRuleError);
});

test("fractional, negative, NaN and non-number bids are refused", () => {
  const m = activeMatch("bid-junk");

  for (const amount of [2.5, -1, Number.NaN, "5" as unknown as number, null as unknown as number]) {
    assert.throws(() => validateBid(m, HOST, { passed: false, amount }), MatchRuleError, `amount ${String(amount)}`);
  }
});

// ── Resolving the round (afterBidPatch) ───────────────────────────

test("a lone host bid marks only the host's side in and writes nothing else", () => {
  const m = activeMatch("lone-host-bid");

  const patch = afterBidPatch(m, { passed: false, amount: 4 }, null);

  assert.deepEqual(patch, { host_bid_in: true, guest_bid_in: false });
});

test("a lone guest bid marks only the guest's side in and writes nothing else", () => {
  const m = activeMatch("lone-bid");

  const patch = afterBidPatch(m, null, { passed: false, amount: 4 });

  assert.deepEqual(patch, { host_bid_in: false, guest_bid_in: true });
});

test("once both bids are in, the higher bid wins the player, pays its amount and the turn moves on", () => {
  const m = activeMatch("both-bids");
  const player = m.state!.currentPlayer!;

  const next = apply(m, afterBidPatch(m, { passed: false, amount: 5 }, { passed: false, amount: 3 }));

  const h = next.state!.history.at(-1)!;
  assert.equal(h.player.id, player.id);
  assert.equal(h.winner, "user");
  assert.equal(h.amountPaid, 5);
  assert.equal(next.state!.userBudget, STARTING_BUDGET - 5);
  assert.equal(next.state!.cpuBudget, STARTING_BUDGET);
  assert.ok(
    next.state!.userRoster.some((e) => e?.player.id === player.id),
    "the winner's roster has him",
  );
  assert.equal(next.turn, 1);
  assert.deepEqual([next.host_bid_in, next.guest_bid_in], [false, false]);
  assert.notEqual(next.state!.currentPlayer!.id, player.id, "the next player is up");
});

test("a tied bid sends the player to the back of the queue and nobody pays", () => {
  const m = activeMatch("tie-once");
  const first = m.state!.currentPlayer!.id;

  const next = apply(m, afterBidPatch(m, { passed: false, amount: 2 }, { passed: false, amount: 2 }));

  const h = next.state!.history.at(-1)!;
  assert.equal(h.tie, true);
  assert.equal(h.winner, null);
  assert.equal(next.state!.queue.at(-1)!.id, first);
  assert.deepEqual([next.state!.userBudget, next.state!.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET]);
});

test("a second tie on the same player is a coin flip, and the winner pays the tied price", () => {
  // Starting state: the player has already tied once and is back up.
  let m = activeMatch("tie-twice");
  const first = m.state!.currentPlayer!.id;
  m = apply(m, afterBidPatch(m, { passed: false, amount: 2 }, { passed: false, amount: 2 }));
  const st = m.state!;
  m = { ...m, state: { ...st, queue: [st.currentPlayer!, ...st.queue.slice(0, -1)], currentPlayer: st.queue.at(-1)! } };
  assert.equal(m.state!.currentPlayer!.id, first);

  const next = apply(m, afterBidPatch(m, { passed: false, amount: 2 }, { passed: false, amount: 2 }));

  const h = next.state!.history.at(-1)!;
  assert.equal(h.player.id, first);
  assert.equal(h.coinFlip, true);
  assert.notEqual(h.winner, null);
  assert.equal(h.amountPaid, 2);
});

test("a broke side's $0 is implied, so the other side's lone bid resolves the round", () => {
  const m = withBudgets(activeMatch("broke-implied"), 25, 0);

  const next = apply(m, afterBidPatch(m, { passed: false, amount: 1 }, null));

  const h = next.state!.history.at(-1)!;
  assert.equal(h.winner, "user");
  assert.equal(h.amountPaid, 1);
  assert.equal(next.turn, 1);
});

test("the bid that leaves both sides broke plays every remaining round in the same write, to the end of the match", () => {
  const m = withBudgets(activeMatch("both-broke"), 0, 1);

  const patch = afterBidPatch(m, null, { passed: false, amount: 1 });

  assert.equal(patch.status, "done");
  assert.ok(patch.state!.userRoster.every(Boolean) && patch.state!.cpuRoster.every(Boolean), "both rosters full");
  assert.ok(patch.series, "the series is played");
});

test("live: a side whose shot clock ran out passes, so the other side's bid wins", () => {
  const m = apply(activeMatch("live-timeout"), { format: "live" });

  const next = apply(m, afterBidPatch(m, { passed: false, amount: 3 }, { passed: true }));

  const h = next.state!.history.at(-1)!;
  assert.equal(h.winner, "user");
  assert.equal(h.amountPaid, 3);
});

test("live: both clocks running out is a mutual pass and the player goes to the back", () => {
  const m = apply(activeMatch("live-both-timeout"), { format: "live" });
  const first = m.state!.currentPlayer!.id;

  const next = apply(m, afterBidPatch(m, { passed: true }, { passed: true }));

  assert.equal(next.state!.history.at(-1)!.winner, null);
  assert.equal(next.state!.queue.at(-1)!.id, first);
});

test("live: a match where the guest's clock runs out every round still finishes", () => {
  let m = apply(activeMatch("live-silent"), { format: "live" });

  for (let g = 0; g < 80 && m.status === "active"; g++) {
    const s = m.state!;
    const host = s.userBudget > 0 ? { passed: false as const, amount: Math.min(s.userBudget, 2) } : null;
    m = apply(m, afterBidPatch(m, host, { passed: true }));
  }

  assert.equal(m.status, "done");
  assert.ok(m.state!.userRoster.every(Boolean) && m.state!.cpuRoster.every(Boolean));
});

test("resolving bids on a match with no draft is refused", () => {
  assert.throws(() => afterBidPatch(newMatch("no-draft"), { passed: true }, { passed: true }), /isn't in progress/);
});

// ── Whole matches ─────────────────────────────────────────────────

test("matches bid to the end finish with full rosters, every dollar accounted for, no player twice, in every game type", () => {
  let hostWins = 0;
  let played = 0;
  for (const cat of CATEGORIES) {
    for (let i = 0; i < 3; i++) {
      const [h, g] = i % 2 ? [aggressive, thrifty] : [thrifty, aggressive];

      const m = playMatch(activeMatch(`full-${cat.id}-${i}`, cat.id), h, g);

      const where = `${cat.id} ${i}`;
      assert.equal(m.status, "done", where);
      const s = m.state!;
      assert.equal(s.phase, "done", where);
      assert.ok(s.userRoster.every(Boolean) && s.cpuRoster.every(Boolean), `${where}: both rosters full`);
      assert.ok(s.userBudget >= 0 && s.cpuBudget >= 0, `${where}: no negative budgets`);
      assert.equal(spentPlusLeft(s.userRoster, s.userBudget), STARTING_BUDGET, where);
      assert.equal(spentPlusLeft(s.cpuRoster, s.cpuBudget), STARTING_BUDGET, where);
      const ids = [...s.userRoster, ...s.cpuRoster].map((e) => e!.player.id);
      assert.equal(new Set(ids).size, ids.length, `${where}: no player drafted twice`);
      assert.ok(m.series && (m.series.userWins === 4 || m.series.cpuWins === 4), where);
      assert.equal(m.winner_id, m.series!.winner === "user" ? HOST : GUEST, where);
      if (m.winner_id === HOST) hostWins++;
      played++;
    }
  }
  assert.ok(hostWins > 0 && hostWins < played, `both sides win some (host won ${hostWins} of ${played})`);
});

test("every player won is placed automatically: a match never stops for a slot choice", () => {
  for (let i = 0; i < 10; i++) {
    let m = activeMatch(`auto-place-${i}`);
    for (let g = 0; g < 80 && m.status === "active"; g++) {
      const s = m.state!;
      assert.notEqual(s.phase, "placing", `match ${i} turn ${g}`);
      m = apply(
        m,
        afterBidPatch(
          m,
          s.userBudget > 0 ? { passed: false, amount: Math.min(s.userBudget, (g * 7) % 6) } : null,
          s.cpuBudget > 0 ? { passed: false, amount: Math.min(s.cpuBudget, (g * 5) % 6) } : null,
        ),
      );
    }
    assert.equal(m.status, "done");
  }
});

test("when both sides spend everything early, the rest of the match plays itself to the end", () => {
  for (let i = 0; i < 10; i++) {
    const m = playMatch(activeMatch(`broke-${i}`, "all-decades"), allIn, i % 2 ? allIn : thrifty);

    assert.equal(m.status, "done", `match ${i}`);
    assert.ok(m.state!.userRoster.every(Boolean) && m.state!.cpuRoster.every(Boolean), `match ${i}: rosters full`);
  }
});

test("a match replays identically from its seed", () => {
  const a = playMatch(activeMatch("replay", "nba-75"), aggressive, thrifty);
  const b = playMatch(activeMatch("replay", "nba-75"), aggressive, thrifty);

  assert.deepEqual(a.state, b.state);
  assert.deepEqual(a.series, b.series);
});
