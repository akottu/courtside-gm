// Playing a whole draft from two sealed lists (resolveSealed, src/domain/pvp/pvpEngine.ts;
// called directly by the sealed-list screen and the CPU arena, and through
// afterListPatch by the match server, which sealedList.test.ts covers).
// Must run inside the draft's seed (coin flips).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSealed } from "@/domain/pvp/pvpEngine";
import { withSeed } from "@/domain/rng";
import { listOf, sealedMatch } from "../../helpers/pvp";

/** A fresh sealed draft and its pool order. */
const fresh = (seed: string) => sealedMatch(seed).state!;

// ── Happy ───────────────────────────────────────────────────────────

test("the higher listed bid wins each player and pays its own bid", () => {
  const m = sealedMatch("resolve-sealed-win");
  const host = listOf(m, (_, i) => (i === 0 ? 6 : "pass"));
  const guest = listOf(m, (_, i) => (i === 0 ? 4 : 1));

  const end = withSeed("resolve-sealed-win", () => resolveSealed(m.state!, host, guest));

  const first = end.history[0];
  assert.equal(first.player.id, m.state!.currentPlayer!.id);
  assert.deepEqual([first.winner, first.amountPaid], ["user", 6]);
  assert.equal(end.phase, "done");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a bid the side can no longer afford when its player comes up counts as a pass, and the history keeps the amount", () => {
  const m = sealedMatch("resolve-sealed-drop");
  // The host spends $20 on the first player, then lists $9 on the second with $5 left.
  const host = listOf(m, (_, i) => (i === 0 ? 20 : i === 1 ? 9 : "pass"));
  const guest = listOf(m, () => 1);

  const end = withSeed("resolve-sealed-drop", () => resolveSealed(m.state!, host, guest));

  const second = end.history.find((h) => h.player.id === m.state!.queue[0].id)!;
  assert.equal(second.userDropped, 9);
  assert.equal(second.winner, "cpu");
});

// ── Invalid input ───────────────────────────────────────────────────

test("lines for players who aren't in the pool are ignored, and a player with no line is a pass", () => {
  const s = fresh("resolve-sealed-junk");
  const junk = [{ player_id: -1, passed: false, amount: 25 }];
  const guest = listOf(sealedMatch("resolve-sealed-junk"), (_, i) => (i === 0 ? "pass" : 2));

  const end = withSeed("resolve-sealed-junk", () => resolveSealed(s, junk, guest));

  assert.equal(end.phase, "done");
  assert.equal(end.history[0].winner, null, "no line from the host and a guest pass: both passed");
  assert.equal(
    end.userBudget + end.userRoster.reduce((t, e) => t + (e?.paid ?? 0), 0),
    25,
    "the junk $25 was never spent",
  );
});
