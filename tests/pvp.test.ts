import assert from "node:assert/strict";
import { test } from "node:test";
import { execSync } from "node:child_process";
import type { BidAction } from "@/domain/draft/draft";
import { flipPerspective } from "@/domain/draft/draft";
import {
  afterBidPatch,
  afterListPatch,
  autoPlacePatch,
  cpuActionFor,
  cpuListFor,
  finishWrites,
  joinPatch,
  MatchRuleError,
  placePatch,
  sealedPool,
  validateBid,
  validateList,
} from "@/domain/pvp/pvpEngine";
import type { SealedBid } from "@/domain/pvp/pvp";
import {
  canCallOff,
  canClaimForfeit,
  eloChange,
  isMyMove,
  missesToTakeover,
  sidesOwing,
  viewFor,
  type MatchRow,
} from "@/domain/pvp/pvp";
import { CATEGORIES } from "@/domain/players/categories";
import { STARTING_BUDGET } from "@/domain/types";

const HOST = "host-1";
const GUEST = "guest-2";

function newMatch(seed: string, category = "hall-of-fame", format: "rounds" | "sealed" = "rounds"): MatchRow {
  return {
    id: "m1",
    code: "ABCDEF",
    category: category as any,
    format,
    visibility: "private",
    round_deadline: null,
    seed,
    host_id: HOST,
    guest_id: null,
    host_name: "Anish",
    guest_name: null,
    status: "waiting",
    state: null,
    turn: 0,
    host_bid_in: false,
    guest_bid_in: false,
    host_ready: false,
    guest_ready: false,
    host_misses: 0,
    guest_misses: 0,
    host_cpu: false,
    guest_cpu: false,
    series: null,
    winner_id: null,
    host_rating_change: null,
    guest_rating_change: null,
    version: 0,
    last_move_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };
}
const apply = (m: MatchRow, patch: object): MatchRow => ({ ...m, ...patch, version: m.version + 1 });

type Policy = (budget: number, rating: number, turn: number) => BidAction;
const aggressive: Policy = (b, r, t) => ({
  passed: false,
  amount: Math.min(b, Math.max(0, Math.floor(r / 12) - (t % 3))),
});
const thrifty: Policy = (b, r, t) =>
  t % 4 === 0 && b > 0 ? { passed: true } : { passed: false, amount: Math.min(b, Math.floor(r / 25)) };

/** Plays a whole match the way the route would, bid order alternating. */
function playMatch(seed: string, category: string, hostP: Policy, guestP: Policy) {
  let m = apply(newMatch(seed, category), joinPatch(newMatch(seed, category), GUEST, "Sam"));
  for (let guard = 0; guard < 200 && m.status === "active"; guard++) {
    const s = m.state!;
    if (s.phase === "bidding") {
      const hostBid = hostP(s.userBudget, s.currentPlayer!.rating, m.turn);
      const guestBid = guestP(s.cpuBudget, s.currentPlayer!.rating, m.turn);
      const firstIsHost = m.turn % 2 === 0;
      const [firstId, firstBid] = firstIsHost ? [HOST, hostBid] : [GUEST, guestBid];
      const firstBroke = (firstIsHost ? s.userBudget : s.cpuBudget) <= 0;
      const secondBroke = (firstIsHost ? s.cpuBudget : s.userBudget) <= 0;
      if (firstBroke || secondBroke) {
        // A broke side never bids; the other side's lone bid resolves the round.
        const actorIsHost = firstBroke ? !firstIsHost : firstIsHost;
        if (firstBroke && secondBroke) assert.fail("both broke should have auto-played");
        const actorId = actorIsHost ? HOST : GUEST;
        assert.throws(() => validateBid(m, actorIsHost ? GUEST : HOST, { passed: false, amount: 0 }), MatchRuleError);
        const bid = actorIsHost ? hostBid : guestBid;
        validateBid(m, actorId, bid);
        m = apply(m, afterBidPatch(m, actorIsHost ? bid : null, actorIsHost ? null : bid));
        continue;
      }
      validateBid(m, firstId, firstBid);
      const p1 = afterBidPatch(m, firstIsHost ? hostBid : null, firstIsHost ? null : guestBid);
      // Secrecy: a lone bid writes only the "bid is in" flags, never state.
      assert.deepEqual(Object.keys(p1).sort(), ["guest_bid_in", "host_bid_in"]);
      m = apply(m, p1);
      assert.throws(() => validateBid(m, firstId, firstBid), MatchRuleError, "double bid rejected");
      validateBid(m, firstIsHost ? GUEST : HOST, firstIsHost ? guestBid : hostBid);
      m = apply(m, afterBidPatch(m, hostBid, guestBid));
    } else if (s.phase === "placing") {
      const placer = s.pendingSide === "user" ? HOST : GUEST;
      const other = placer === HOST ? GUEST : HOST;
      assert.throws(() => placePatch(m, other, s.placementOptions![0]), MatchRuleError);
      assert.throws(() => placePatch(m, placer, 99), MatchRuleError);
      m = apply(m, placePatch(m, placer, s.placementOptions![s.placementOptions!.length - 1]));
    } else {
      assert.fail(`stuck in phase ${s.phase}`);
    }
  }
  return m;
}

// Baseline re-recorded for data-only changes: the NBA 75 pool, then jersey teams
// and numbers (game outcomes verified identical both times). Re-recorded again
// on Nov 25 2026 after three weeks of deliberate changes: new pools (more games
// per run), the ratings passes, CPU bidding floors and tiers, and chemistry.
// Re-recorded Nov 27 2026: the CPU brain (src/domain/cpu/cpuBrain) and luck that depends on
// the players dealt (src/domain/simulation/luck).
// Re-recorded Dec 1 2026: every NBA player rated under 65 lifted to 65–69 (data only;
// the new rating colors don't change a game, checked by running both).
// Re-recorded Dec 2 2026: 641 pool entries had another player's id (so draws deduplicated two
// different players as one); every entry now has its own player's id (data only).
// Re-recorded Dec 2 2026 again: celebrities, movie characters and never-played draft picks rated under 50.
// Re-recorded Dec 3 2026: "Redd" renamed "Michael Redd" (a name in the hashed games; data only).
test("CPU games are unchanged by the two-sided engine (golden digest)", () => {
  const out = execSync("npx tsx tests/golden.ts", { encoding: "utf8" }).trim();
  assert.equal(out, "480 games digest 5631d880cf75e7188e269a518f1843046b9d1245aebdb5699006dd4e164bdfaa");
});

test("full matches finish with legal rosters and budgets, in every game type", () => {
  let hostWins = 0;
  for (const cat of CATEGORIES) {
    for (let i = 0; i < 25; i++) {
      const m = playMatch(`seed-${cat.id}-${i}`, cat.id, i % 2 ? aggressive : thrifty, i % 2 ? thrifty : aggressive);
      assert.equal(m.status, "done", `${cat.id} ${i} finished`);
      const s = m.state!;
      assert.equal(s.phase, "done");
      assert.ok(s.userRoster.every(Boolean) && s.cpuRoster.every(Boolean), "both rosters full");
      assert.ok(s.userBudget >= 0 && s.cpuBudget >= 0, "no negative budgets");
      const spentHost = s.userRoster.reduce((t, e) => t + e!.paid, 0);
      const spentGuest = s.cpuRoster.reduce((t, e) => t + e!.paid, 0);
      assert.equal(spentHost + s.userBudget, STARTING_BUDGET);
      assert.equal(spentGuest + s.cpuBudget, STARTING_BUDGET);
      const ids = [...s.userRoster, ...s.cpuRoster].map((e) => e!.player.id);
      assert.equal(new Set(ids).size, 10, "no player drafted twice");
      assert.ok(m.series && (m.series.userWins === 4 || m.series.cpuWins === 4));
      assert.equal(m.winner_id, m.series!.winner === "user" ? HOST : GUEST);
      if (m.winner_id === HOST) hostWins++;
    }
  }
  assert.ok(hostWins > 0 && hostWins < 125, "both sides can win");
});

test("round by round, every player won is placed automatically: no one ever picks a slot", () => {
  // Manual slot picking was removed on Nov 16 2026; each win goes straight to
  // its lowest-penalty slot and rosters are re-optimised at the end.
  for (let i = 0; i < 30; i++) {
    let m = apply(newMatch(`place-${i}`), joinPatch(newMatch(`place-${i}`), GUEST, "Sam"));
    for (let g = 0; g < 80 && m.status === "active"; g++) {
      const s = m.state!;
      assert.notEqual(s.phase, "placing", "no placing phase");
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
    assert.ok(m.state!.userRoster.every(Boolean) && m.state!.cpuRoster.every(Boolean), "both rosters full");
  }
});

test("sealed lists never wait on a slot choice", () => {
  const m0 = newMatch("sealed-auto", "hall-of-fame", "sealed");
  const m = apply(m0, joinPatch(m0, GUEST, "Sam"));
  assert.deepEqual(m.state!.humans, []);
});

test("a match replays identically from its seed", () => {
  const a = playMatch("replay", "nba-75", aggressive, thrifty);
  const b = playMatch("replay", "nba-75", aggressive, thrifty);
  assert.deepEqual(a.state, b.state);
  assert.deepEqual(a.series, b.series);
});

test("big spenders run out of money and the match still finishes", () => {
  const allIn: Policy = (b) => ({ passed: false, amount: b });
  for (let i = 0; i < 40; i++) {
    const m = playMatch(`broke-${i}`, "all-decades", allIn, i % 2 ? allIn : thrifty);
    assert.equal(m.status, "done");
    assert.ok(m.state!.userRoster.every(Boolean) && m.state!.cpuRoster.every(Boolean));
  }
});

test("tied bids requeue, and a second tie on the same player is a coin flip", () => {
  const same: Policy = (b) => ({ passed: false, amount: Math.min(b, 2) });
  let m = apply(newMatch("ties"), joinPatch(newMatch("ties"), GUEST, "Sam"));
  const first = m.state!.currentPlayer!.id;
  m = apply(m, afterBidPatch(m, same(25, 0, 0), same(25, 0, 0)));
  const h1 = m.state!.history.at(-1)!;
  assert.equal(h1.tie, true);
  assert.equal(h1.winner, null);
  assert.equal(m.state!.queue.at(-1)!.id, first, "tied player goes to the back");
  // Bring the tied player straight back up (as the queue eventually would).
  const st = m.state!;
  const back = st.queue.at(-1)!;
  m = { ...m, state: { ...st, queue: [st.currentPlayer!, ...st.queue.slice(0, -1)], currentPlayer: back } };
  assert.equal(m.state!.currentPlayer?.id, first);
  m = apply(m, afterBidPatch(m, same(m.state!.userBudget, 0, 0), same(m.state!.cpuBudget, 0, 0)));
  const h2 = m.state!.history.filter((h) => h.player.id === first).at(-1)!;
  assert.equal(h2.coinFlip, true);
  assert.notEqual(h2.winner, null);
});

test("bids are validated against the bidder's own budget", () => {
  const m = apply(newMatch("v"), joinPatch(newMatch("v"), GUEST, "Sam"));
  assert.throws(() => validateBid(m, HOST, { passed: false, amount: 26 }), MatchRuleError);
  assert.throws(() => validateBid(m, HOST, { passed: false, amount: 2.5 }), MatchRuleError);
  assert.throws(() => validateBid(m, HOST, { passed: false, amount: -1 }), MatchRuleError);
  assert.throws(() => validateBid(m, "stranger", { passed: true }), MatchRuleError);
  assert.equal(validateBid(m, GUEST, { passed: false, amount: 25 }), "cpu");
  assert.throws(() => joinPatch({ ...m }, "x", "x"), MatchRuleError, "can't join an active match");
  assert.throws(() => joinPatch(newMatch("v"), HOST, "Anish"), MatchRuleError, "can't join your own");
});

test("each player sees the match from their own side", () => {
  const m = playMatch("views", "modern-day", aggressive, thrifty);
  const host = viewFor(m, HOST);
  const guest = viewFor(m, GUEST);
  assert.deepEqual(
    guest.state!.userRoster.map((e) => e!.player.id),
    m.state!.cpuRoster.map((e) => e!.player.id),
  );
  assert.equal(guest.state!.userBudget, m.state!.cpuBudget);
  assert.equal(host.series!.winner === "user", guest.series!.winner === "cpu");
  assert.equal(guest.opponentName, "Anish");
  assert.equal(host.opponentName, "Sam");
  assert.deepEqual(flipPerspective(flipPerspective(m.state!)), m.state, "flipping twice is the identity");
});

test("finishing writes opposite results and zero-sum ratings", () => {
  const m = playMatch("finish", "2010s-stars", aggressive, thrifty);
  const w = finishWrites(m, m.state!, m.series!, { host: 1000, guest: 1000 });
  const [hostRow, guestRow] = w.games;
  assert.equal(hostRow.user_won, !guestRow.user_won);
  assert.equal(hostRow.series_result, guestRow.series_result);
  assert.equal(hostRow.mode, "pvp_async");
  assert.equal(hostRow.opponent_name, "Sam");
  assert.equal(guestRow.opponent_name, "Anish");
  assert.equal(hostRow.user_avg_rating, guestRow.cpu_avg_rating);
  assert.equal(w.hostRatingChange, -w.guestRatingChange);
  assert.equal(Math.abs(w.hostRatingChange), 32, "even match moves 32 at K=64");
  assert.ok(!/CPU/.test(hostRow.recap_text ?? ""), "recap names the opponent, not the CPU");
  // src/domain/pvp/rating: a 200-point favourite expects 59.6%, so a win at K=64 earns 26.
  assert.equal(eloChange(1200, 1000, 1), 26);
});

test("whose move it is, and forfeit eligibility", () => {
  let m = apply(newMatch("turns"), joinPatch(newMatch("turns"), GUEST, "Sam"));
  assert.deepEqual(sidesOwing(m), ["user", "cpu"]);
  assert.ok(isMyMove(m, HOST) && isMyMove(m, GUEST));
  m = apply(m, afterBidPatch(m, { passed: false, amount: 3 }, null));
  assert.ok(!isMyMove(m, HOST) && isMyMove(m, GUEST));
  const stale = { ...m, last_move_at: new Date(Date.now() - 73 * 3600 * 1000).toISOString() };
  assert.ok(canClaimForfeit(stale, HOST), "host waited 72h on the guest");
  assert.ok(!canClaimForfeit(stale, GUEST), "the one who owes the move can't claim");
  assert.ok(!canClaimForfeit(m, HOST), "not before 72 hours");
});

// --- Sealed lists -----------------------------------------------------------

function sealedMatch(seed: string, category = "hall-of-fame") {
  const m0 = newMatch(seed, category, "sealed");
  return apply(m0, joinPatch(m0, GUEST, "Sam"));
}
const listOf = (m: MatchRow, f: (rating: number, i: number) => SealedBid["amount"] | "pass"): SealedBid[] =>
  sealedPool(m.state!).map((p, i) => {
    const v = f(p.rating, i);
    return v === "pass" ? { player_id: p.id, passed: true, amount: 0 } : { player_id: p.id, passed: false, amount: v };
  });

test("sealed: the whole draft resolves once both lists are in", () => {
  for (const cat of CATEGORIES) {
    for (let i = 0; i < 25; i++) {
      let m = sealedMatch(`sealed-${cat.id}-${i}`, cat.id);
      const host = validateList(
        m,
        HOST,
        listOf(m, (r, j) => ((r + j + i) % 4 === 0 ? "pass" : Math.floor(r / 10) - (j % 4))),
      ).list;
      const p1 = afterListPatch(m, host, null);
      assert.deepEqual(Object.keys(p1).sort(), ["guest_bid_in", "host_bid_in"], "a lone list reveals nothing");
      m = apply(m, p1);
      assert.throws(() => validateList(m, HOST, host), MatchRuleError, "can't resubmit");
      const guest = validateList(
        m,
        GUEST,
        listOf(m, (r, j) => (j % 3 === 0 ? 9 : Math.floor(r / 20))),
      ).list;
      m = apply(m, afterListPatch(m, host, guest));
      assert.equal(m.status, "done");
      const s = m.state!;
      assert.ok(s.userRoster.every(Boolean) && s.cpuRoster.every(Boolean));
      assert.ok(s.userBudget >= 0 && s.cpuBudget >= 0);
      assert.equal(new Set([...s.userRoster, ...s.cpuRoster].map((e) => e!.player.id)).size, 10);
      assert.equal(s.userRoster.reduce((t, e) => t + e!.paid, 0) + s.userBudget, STARTING_BUDGET);
      assert.equal(s.cpuRoster.reduce((t, e) => t + e!.paid, 0) + s.cpuBudget, STARTING_BUDGET);
    }
  }
});

test("sealed: 9, 9, 9 wins the first two and the third is dropped", () => {
  let m = sealedMatch("nines");
  // Host bids $9 on the first three players and passes the rest; guest passes everything.
  const host = listOf(m, (_r, i) => (i < 3 ? 9 : "pass"));
  const guest = listOf(m, () => "pass");
  const pool = sealedPool(m.state!);
  m = apply(m, afterListPatch(m, host, guest));
  const h = m.state!.history;
  const first = h.find((e) => e.player.id === pool[0].id && !e.autoAwarded)!;
  const second = h.find((e) => e.player.id === pool[1].id && !e.autoAwarded)!;
  const third = h.find((e) => e.player.id === pool[2].id && !e.autoAwarded)!;
  assert.equal(first.winner, "user");
  assert.equal(first.amountPaid, 9);
  assert.equal(second.winner, "user");
  assert.equal(third.userDropped, 9, "only $7 left, so the $9 bid is dropped");
  assert.equal(third.userPassed, true);
  const paid = m.state!.userRoster.reduce((t, e) => t + e!.paid, 0);
  assert.equal(paid, 18);
});

test("sealed: tied bids go to the back, then a coin flip", () => {
  let m = sealedMatch("sealed-ties");
  const pool = sealedPool(m.state!);
  const same = listOf(m, (_r, i) => (i === 0 ? 3 : "pass"));
  m = apply(m, afterListPatch(m, same, same));
  const rounds = m.state!.history.filter((e) => e.player.id === pool[0].id);
  assert.equal(rounds[0].tie, true);
  assert.equal(rounds[0].winner, null);
  assert.equal(rounds[1].coinFlip, true);
  assert.notEqual(rounds[1].winner, null);
  assert.equal(rounds[1].amountPaid, 3);
});

test("sealed: lists are validated and resolution is reproducible", () => {
  const m = sealedMatch("sealed-v");
  const good = listOf(m, () => 2);
  assert.throws(() => validateList(m, HOST, good.slice(1)), MatchRuleError, "must cover the whole pool");
  assert.throws(() => validateList(m, HOST, [...good.slice(1), good[1]]), MatchRuleError, "no duplicates");
  assert.throws(
    () =>
      validateList(
        m,
        HOST,
        good.map((b, i) => (i === 0 ? { ...b, amount: 26 } : b)),
      ),
    MatchRuleError,
  );
  assert.throws(
    () =>
      validateList(
        m,
        HOST,
        good.map((b, i) => (i === 0 ? { ...b, player_id: -5 } : b)),
      ),
    MatchRuleError,
  );
  assert.throws(() => validateBid(m, HOST, { passed: true }), MatchRuleError, "no round bids in a sealed match");
  assert.throws(() => validateList(newMatch("x"), HOST, good), MatchRuleError);
  const a = apply(
    m,
    afterListPatch(
      m,
      good,
      listOf(m, () => 2),
    ),
  );
  const b = apply(
    m,
    afterListPatch(
      m,
      good,
      listOf(m, () => 2),
    ),
  );
  assert.deepEqual(a.state, b.state);
  assert.deepEqual(a.series, b.series);
  const w = finishWrites(a, a.state!, a.series!, { host: 1000, guest: 1000 });
  assert.equal(w.games[0].user_won, !w.games[1].user_won);
});

// --- Live format ------------------------------------------------------------

test("live: round-by-round bidding rules, and a timed-out round counts as passes", () => {
  const m0 = newMatch("live-1", "hall-of-fame", "rounds");
  const live0 = { ...m0, format: "live" as const };
  let m = apply(live0, joinPatch(live0, GUEST, "Sam"));
  assert.equal(validateBid(m, HOST, { passed: false, amount: 3 }), "user", "live takes round bids");
  assert.throws(() => validateList(m, HOST, []), MatchRuleError, "live has no sealed lists");
  // Host bid, guest timed out: the server fills the guest in as a pass.
  m = apply(m, afterBidPatch(m, { passed: false, amount: 3 }, { passed: true }));
  const last = m.state!.history.at(-1)!;
  assert.equal(last.winner, "user");
  assert.equal(last.amountPaid, 3);
  // Both timed out: a mutual pass, which goes to the back like any deadlock.
  const before = m.state!.currentPlayer!.id;
  m = apply(m, afterBidPatch(m, { passed: true }, { passed: true }));
  assert.equal(m.state!.history.at(-1)!.tie, true);
  assert.equal(m.state!.queue.at(-1)!.id, before);
  // A whole live match where the guest never bids still finishes.
  for (let g = 0; g < 80 && m.status === "active"; g++) {
    const s = m.state!;
    if (s.phase === "placing") {
      m = apply(m, autoPlacePatch(m)); // the placer's clock ran out too
      continue;
    }
    m = apply(
      m,
      afterBidPatch(m, s.userBudget > 0 ? { passed: false, amount: Math.min(s.userBudget, 2) } : null, {
        passed: true,
      }),
    );
  }
  assert.equal(m.status, "done");
});

test("the CPU can play either seat to the end of a match with legal moves", () => {
  for (let i = 0; i < 25; i++) {
    let m = apply(newMatch(`cpu-${i}`), joinPatch(newMatch(`cpu-${i}`), GUEST, "Sam"));
    // The guest went quiet; the CPU plays their seat, the host plays normally.
    m = { ...m, guest_cpu: true };
    for (let g = 0; g < 80 && m.status === "active"; g++) {
      const s = m.state!;
      if (s.phase === "placing") {
        m = apply(m, autoPlacePatch(m));
        continue;
      }
      const cpu = cpuActionFor(m, "cpu");
      if (!cpu.passed) assert.ok(cpu.amount >= 0 && cpu.amount <= s.cpuBudget, "CPU bid within budget");
      m = apply(
        m,
        afterBidPatch(
          m,
          s.userBudget > 0 ? { passed: false, amount: Math.min(s.userBudget, g % 4) } : null,
          s.cpuBudget > 0 ? cpu : null,
        ),
      );
    }
    assert.equal(m.status, "done");
  }
  const sealed0 = newMatch("cpu-sealed", "hall-of-fame", "sealed");
  const sealed = apply(sealed0, joinPatch(sealed0, GUEST, "Sam"));
  const list = cpuListFor(sealed, "user");
  assert.equal(list.length, sealedPool(sealed.state!).length);
  assert.ok(list.every((l) => l.passed || (l.amount >= 0 && l.amount <= STARTING_BUDGET)));
});

test("calling it off: only when the other side is the one holding it up and has gone quiet", () => {
  assert.equal(missesToTakeover("rounds"), 2);
  assert.equal(missesToTakeover("live"), 3);
  const base = apply(newMatch("calloff"), joinPatch(newMatch("calloff"), GUEST, "Sam"));
  // Host has bid; guest owes.
  const m = {
    ...base,
    host_bid_in: true,
    round_deadline: new Date(Date.now() + 3600e3).toISOString(),
    last_move_at: new Date().toISOString(),
  };
  assert.equal(canCallOff(m, HOST), false, "guest still has time");
  assert.equal(canCallOff({ ...m, guest_misses: 1 }, HOST), true, "guest already missed a clock");
  assert.equal(canCallOff({ ...m, guest_cpu: true }, HOST), true, "CPU is playing for the guest");
  assert.equal(canCallOff({ ...m, guest_misses: 1 }, GUEST), false, "the late player can't call it off");
  assert.equal(
    canCallOff({ ...m, round_deadline: new Date(Date.now() - 1000).toISOString() }, HOST),
    true,
    "guest's clock ran out",
  );
  // Matches from before clocks: a day of silence.
  const old = { ...m, round_deadline: null, last_move_at: new Date(Date.now() - 25 * 3600e3).toISOString() };
  assert.equal(canCallOff(old, HOST), true);
  assert.equal(canCallOff({ ...old, last_move_at: new Date().toISOString() }, HOST), false);
});
