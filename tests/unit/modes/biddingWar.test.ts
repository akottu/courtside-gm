// A Bidding War draft vs the CPU, move by move (startWar, warRaise, warDrop,
// cpuWarMove, canRaise, warOpener, cpuWarLimit; src/domain/modes/biddingWar.ts):
// each player opens an auction, the sides raise $1 in turns, and dropping out
// hands him to whoever holds the price, at that price.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canRaise,
  cpuWarLimit,
  cpuWarMove,
  openMatchWar,
  seatWarRaises,
  startWar,
  warDrop,
  warOpener,
  warRaise,
} from "@/domain/modes/biddingWar";
import type { DraftState } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { freshDraft } from "../../helpers/coreCpu";

const opened = (seed: string, extra: Partial<DraftState> = {}) =>
  withSeed(seed, () => startWar({ ...freshDraft(seed), mode: "bidding-war", ...extra }));
/** The war with the CPU's limit set, so its moves are known. */
const withLimit = (s: DraftState, cpuLimit: number): DraftState => ({ ...s, war: { ...s.war!, cpuLimit } });

// ── Happy ────────────────────────────────────────────────────────────

test("the first player's auction opens at $0 with you to move, and the opener alternates", () => {
  const s = opened("war-open");
  assert.deepEqual(
    { price: s.war!.price, leader: s.war!.leader, turn: s.war!.turn, player: s.war!.playerId },
    { price: 0, leader: null, turn: "user", player: s.currentPlayer!.id },
  );
  assert.equal(warOpener({ history: [{} as never] }), "cpu");
});

test("you raise, the CPU raises, you drop: the CPU has him at its $2", () => {
  let s = withLimit(opened("war-cpu-wins"), 10);
  s = warRaise(s, "user");
  assert.deepEqual([s.war!.price, s.war!.leader, s.war!.turn], [1, "user", "cpu"]);
  s = cpuWarMove(s);
  assert.deepEqual([s.war!.price, s.war!.leader, s.war!.turn], [2, "cpu", "user"]);
  const player = s.currentPlayer!.id;
  s = warDrop(s, "user");
  assert.equal(s.phase, "revealing");
  assert.equal(s.war, null);
  assert.deepEqual([s.reveal!.winner, s.reveal!.amountPaid, s.reveal!.player.id], ["cpu", 2, player]);
  assert.equal(s.cpuBudget, 23);
});

test("the CPU drops past its limit: you have him at your price", () => {
  let s = withLimit(opened("war-you-win"), 2);
  s = warRaise(s, "user"); // $1
  s = cpuWarMove(s); // CPU $2
  s = warRaise(s, "user"); // $3
  s = cpuWarMove(s); // $4 is past its limit: it drops
  assert.deepEqual([s.phase, s.reveal!.winner, s.reveal!.amountPaid, s.userBudget], ["revealing", "user", 3, 22]);
});

test("the CPU's limit is its standard bid on him, never past its money", () => {
  const s = withSeed("war-limit", () => freshDraft("war-limit", { difficulty: "legend" }));
  const limit = withSeed("w", () => cpuWarLimit(s));
  assert.ok(limit >= 0 && limit <= s.cpuBudget, `limit ${limit}`);
  // With a dollar left, it can't go past it (it may keep the dollar).
  const broke = withSeed("w", () => cpuWarLimit({ ...s, cpuBudget: 1 }));
  assert.ok(broke >= 0 && broke <= 1, `limit with $1: ${broke}`);
});

test("head-to-head, the auction opens the same way but carries no CPU limit", () => {
  const s = withSeed("war-match-open", () => openMatchWar({ ...freshDraft("war-match-open"), mode: "bidding-war" }));
  assert.deepEqual([s.war!.price, s.war!.turn, s.war!.cpuLimit], [0, "user", 0]);
});

test("a seat raises while the next dollar is within its limit, and not past it", () => {
  const s = withLimit(opened("war-seat"), 0);
  assert.equal(seatWarRaises(s, 3), true);
  const at3 = { ...s, war: { ...s.war!, price: 3 } };
  assert.equal(seatWarRaises(at3, 3), false);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("you drop before anyone bids: the CPU can take him for $1", () => {
  let s = withLimit(opened("war-open-drop"), 5);
  s = warDrop(s, "user");
  assert.deepEqual([s.phase, s.war!.turn], ["bidding", "cpu"]);
  s = cpuWarMove(s);
  assert.deepEqual([s.reveal!.winner, s.reveal!.amountPaid], ["cpu", 1]);
});

test("nobody bids: a mutual pass, and he goes back in the pool", () => {
  let s = withLimit(opened("war-nobody"), 0);
  s = cpuWarMove(warDrop(s, "user"));
  assert.equal(s.phase, "revealing");
  assert.equal(s.reveal!.winner, null);
});

test("with no money you can't raise, and opening broke drops you at once", () => {
  const s = opened("war-broke", { userBudget: 0 });
  assert.equal(canRaise(s, "user"), false);
  assert.deepEqual([s.war!.out.user, s.war!.turn], [true, "cpu"]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a seat with no auction open, or without the money, doesn't raise", () => {
  assert.equal(seatWarRaises(freshDraft("war-seat-none"), 10), false);
  assert.equal(seatWarRaises({ ...opened("war-seat-broke"), userBudget: 0 }, 10), false);
});

test("moving out of turn changes nothing", () => {
  const s = opened("war-out-of-turn");
  assert.equal(warRaise(s, "cpu"), s);
  assert.equal(warDrop(s, "cpu"), s);
  assert.equal(cpuWarMove(s), s);
});

test("an auction already open isn't opened again, and none opens outside bidding", () => {
  const s = warRaise(opened("war-twice"), "user");
  assert.equal(startWar(s), s);
  const revealing = { ...freshDraft("war-closed"), phase: "revealing" as const };
  assert.equal(startWar(revealing), revealing);
});
