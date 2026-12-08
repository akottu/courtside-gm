// A Mulligan call in a head-to-head match (stealPatch, autoStealPatch and cpuStealFor
// in src/domain/pvp/pvpEngine.ts, which decide a mulligan on offer the same way as a steal).
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterBidPatch, autoStealPatch, cpuStealFor, MatchRuleError, stealPatch } from "@/domain/pvp/pvpEngine";
import type { MatchRow } from "@/domain/pvp/pvp";
import { apply, GUEST, HOST } from "../../helpers/pvp";
import { modeMatch } from "../../helpers/corePvp";

/** A Mulligan match where the guest has just outbid the host ($6 to $3) on the first player. */
function hostOutbid(seed: string): MatchRow {
  const m = modeMatch(seed, "mulligan");
  return apply(m, afterBidPatch(m, { passed: false, amount: 3 }, { passed: false, amount: 6 }));
}

// ── Happy ───────────────────────────────────────────────────────────

test("the outbid host is offered the mulligan, and calling it puts the player straight back up", () => {
  const m = hostOutbid("mull-h2h-call");
  assert.equal(m.state!.phase, "stealing");
  const player = m.state!.mulligan!.offer!.player;

  const next = apply(m, stealPatch(m, HOST, true));

  assert.equal(next.state!.phase, "bidding");
  assert.equal(next.state!.currentPlayer!.id, player.id);
  assert.equal(next.state!.mulligan!.left.user, 0);
});

test("out of time, the sale stands and the draft moves on", () => {
  const m = hostOutbid("mull-h2h-timeout");
  const player = m.state!.mulligan!.offer!.player;

  const next = apply(m, autoStealPatch(m));

  assert.ok(next.state!.cpuRoster.some((e) => e?.player.id === player.id));
  assert.equal(next.state!.mulligan!.left.user, 1);
});

test("a CPU seat on the offer makes a call at its level", () => {
  const m = hostOutbid("mull-h2h-cpu");
  assert.equal(typeof cpuStealFor(m), "boolean");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the guest, who won him, can't call the host's mulligan", () => {
  const m = hostOutbid("mull-h2h-wrong");
  assert.throws(
    () => stealPatch(m, GUEST, true),
    (e: unknown) => e instanceof MatchRuleError && e.message === "It's your opponent's call.",
  );
});
