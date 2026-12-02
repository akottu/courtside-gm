// What happens once a bid's reveal has been shown: advanceAfterReveal
// (src/domain/draft/draft.ts). The CPU game (GameContext, useModeDraft,
// groupGauntlet) calls it after the reveal animation: the next player comes
// up, a coin-flip win is placed now, and a full roster starts the free
// transfers or ends the draft.
// Invalid input: n/a, it takes the draft engine's own state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceAfterReveal, resolveRound, startNomination, type DraftState } from "@/domain/draft/draft";
import { withSeed } from "@/domain/rng";
import type { Player } from "@/domain/types";
import { madeUpPlayer } from "../../helpers/draft";
import { PASS, bid, freshDraft, rosterOf } from "../../helpers/coreCpu";

const ids = (ps: Player[]) => ps.map((p) => p.id);
const extras = (positions: string[]) => positions.map((pos) => madeUpPlayer(80, [pos]));

// ── Happy ───────────────────────────────────────────────────────────

test("after a won player is shown, the next player in line comes up for bid", () => {
  const s0 = freshDraft("aar-next");
  const shown = resolveRound(s0, bid(4), bid(2));
  const s = advanceAfterReveal(shown);
  assert.equal(s.phase, "bidding");
  assert.equal(s.currentPlayer?.id, s0.queue[0].id);
  assert.deepEqual(ids(s.queue), ids(s0.queue.slice(1)));
  assert.equal(s.reveal, null);
});

test("after a first tie, the tied player goes to the back of the line and the next one comes up", () => {
  const s0 = freshDraft("aar-tie");
  const s = advanceAfterReveal(resolveRound(s0, bid(3), bid(3)));
  assert.equal(s.currentPlayer?.id, s0.queue[0].id);
  assert.deepEqual(ids(s.queue), [...ids(s0.queue.slice(1)), s0.currentPlayer!.id]);
});

test("a coin-flip win is placed on the winner's roster once the flip has been shown", () => {
  const s0 = freshDraft("aar-flip");
  const player = s0.currentPlayer!;
  const shown = withSeed("aar-flip", () => resolveRound({ ...s0, tieCounts: { [player.id]: 1 } }, bid(2), bid(2)));
  const winner = shown.pendingSide!;
  const s = withSeed("aar-flip", () => advanceAfterReveal(shown));
  const roster = winner === "user" ? s.userRoster : s.cpuRoster;
  assert.deepEqual(
    roster.filter((e) => e).map((e) => [e!.player.id, e!.paid]),
    [[player.id, 2]],
  );
  assert.deepEqual([s.pendingEntry, s.pendingSide, s.phase], [null, null, "bidding"]);
});

test("when the CPU's roster fills, the free transfers to the user begin with the next player in line", () => {
  const s0 = freshDraft("aar-fill");
  // Starting state: the CPU has four players and five are left (the one up and four waiting).
  const start: DraftState = {
    ...s0,
    queue: s0.queue.slice(0, 4),
    cpuRoster: [...rosterOf(extras(["PG", "SG", "SF", "PF"])), null],
  };
  const s = advanceAfterReveal(resolveRound(start, PASS, bid(1)));
  assert.equal(s.phase, "auto-awarding");
  assert.deepEqual([s.autoAward?.side, s.autoAward?.player.id], ["user", start.queue[0].id]);
  assert.equal(s.userRoster.filter((e) => e).length, 1);
});

test("when the user fills its roster and nobody is left in line, the draft ends with both rosters re-seated", () => {
  const s0 = freshDraft("aar-done");
  // Both sides have four; the user holds a point guard at center that re-seating moves.
  const pg = madeUpPlayer(80, ["PG"]);
  const start: DraftState = {
    ...s0,
    queue: [],
    userRoster: [null, ...rosterOf(extras(["SG", "SF", "PF"])), ...rosterOf([pg])],
    cpuRoster: [...rosterOf(extras(["PG", "SG", "SF", "PF"])), null],
  };
  const userWins = advanceAfterReveal(resolveRound(start, bid(3), bid(1)));
  // The CPU still has a slot: it gets nothing more (the queue is empty), so the draft ends.
  assert.equal(userWins.phase, "done");
  assert.equal(userWins.userRoster[0]?.player.id, pg.id, "the point guard is re-seated at PG");
  assert.deepEqual([userWins.currentPlayer, userWins.reveal, userWins.queue], [null, null, []]);
});

test("in Nomination an unsold player waits on hold and the next nominator picks", () => {
  const s0 = withSeed("aar-nom", () => startNomination(freshDraft("aar-nom"), "user"));
  const up = s0.queue[0];
  const bidding: DraftState = { ...s0, currentPlayer: up, queue: s0.queue.slice(1), phase: "bidding" };
  const s = advanceAfterReveal(resolveRound(bidding, PASS, PASS));
  assert.equal(s.phase, "nominating");
  assert.deepEqual(s.nomination?.hold, [up.id]);
  assert.equal(s.currentPlayer, null);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("outside the reveal nothing happens: the same state comes back", () => {
  const s0 = freshDraft("aar-phase");
  assert.equal(advanceAfterReveal(s0), s0);
});
