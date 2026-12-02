// Playing through everything that needs no decision: settle (src/domain/draft/draft.ts).
// The server (match engine, bots, sealed lists) and the CPU's look-ahead use
// it to go from a resolved bid straight to the next point someone acts: the
// next bid, a nomination, or the end of the draft.
// Invalid input: n/a, it takes the draft engine's own state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRound, settle, startNomination, type DraftState } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import { madeUpPlayer } from "../../helpers/draft";
import { PASS, bid, freshDraft, rosterOf } from "../../helpers/coreCpu";

// ── Happy ───────────────────────────────────────────────────────────

test("after a bid is resolved it stops at the next bid, with the next player up", () => {
  const s0 = freshDraft("st-next");
  const s = settle(resolveRound(s0, bid(4), bid(2)));
  assert.equal(s.phase, "bidding");
  assert.equal(s.currentPlayer?.id, s0.queue[0].id);
});

test("when a roster fills it plays every free transfer and ends the draft", () => {
  const s0 = freshDraft("st-fill");
  const cpuFour = rosterOf(["PG", "SG", "SF", "PF"].map((pos) => madeUpPlayer(80, [pos])));
  const start: DraftState = { ...s0, queue: s0.queue.slice(0, 5), cpuRoster: [...cpuFour, null] };
  const s = settle(resolveRound(start, PASS, bid(1)));
  assert.equal(s.phase, "done");
  assert.equal(s.userRoster.filter((e) => e).length, 5);
  assert.equal(s.history.filter((h) => h.autoAwarded).length, 5);
});

test("in Nomination it stops when someone has to nominate", () => {
  const s0 = withSeed("st-nom", () => startNomination(freshDraft("st-nom"), "cpu"));
  const up = s0.queue[0];
  const bidding: DraftState = { ...s0, currentPlayer: up, queue: s0.queue.slice(1), phase: "bidding" };
  const s = settle(resolveRound(bidding, bid(3), bid(1)));
  assert.equal(s.phase, "nominating");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a draft waiting for a bid comes back unchanged", () => {
  const s0 = freshDraft("st-bidding");
  assert.equal(settle(s0), s0);
  const done = { ...s0, phase: "done" as const };
  assert.equal(settle(done), done);
});
