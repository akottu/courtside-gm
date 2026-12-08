// You Cut, I Choose in a head-to-head match (nominatePatch, autoNominatePatch in
// src/domain/pvp/pvpEngine.ts): each player into Team A is a whole move, and the
// choice ends the match with the series played.
import assert from "node:assert/strict";
import { test } from "node:test";
import { autoNominatePatch, MatchRuleError, nominatePatch } from "@/domain/pvp/pvpEngine";
import type { MatchRow } from "@/domain/pvp/pvp";
import { apply, GUEST, HOST } from "../../helpers/pvp";
import { modeMatch } from "../../helpers/corePvp";

/** A joined You Cut, I Choose match with the host cutting (the coin flip overridden). */
function cutMatch(seed: string): MatchRow {
  const m = modeMatch(seed, "cut-and-choose");
  const s = m.state!;
  return { ...m, state: { ...s, nomination: { ...s.nomination!, next: "user" }, cut: { cutter: "user", teamA: [] } } };
}

// ── Happy ───────────────────────────────────────────────────────────

test("each player the host puts in Team A is a move: the turn moves on, and it's still the host's", () => {
  const m = cutMatch("cut-h2h-move");
  const patch = nominatePatch(m, HOST, m.state!.queue[0].id);
  assert.equal(patch.turn, m.turn + 1);
  assert.deepEqual(patch.state!.cut!.teamA, [m.state!.queue[0].id]);
  assert.equal(patch.state!.nomination!.next, "user");
});

test("five in, the guest chooses, and the match is done with the series played", () => {
  let m = cutMatch("cut-h2h-done");
  for (const p of m.state!.queue.slice(0, 5)) m = apply(m, nominatePatch(m, HOST, p.id));
  assert.equal(m.state!.nomination!.next, "cpu");
  const done = apply(m, nominatePatch(m, GUEST, m.state!.queue[0].id));
  assert.equal(done.status, "done");
  assert.ok(done.series && done.series.games.length >= 4);
});

test("out of time, the best player left goes into Team A for the cutter", () => {
  const m = cutMatch("cut-h2h-timeout");
  const best = [...m.state!.queue].sort((a, b) => b.rating - a.rating)[0];
  const patch = autoNominatePatch(m);
  assert.deepEqual(patch.state!.cut!.teamA, [best.id]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the chooser can't move while the host is cutting", () => {
  const m = cutMatch("cut-h2h-wrong");
  assert.throws(
    () => nominatePatch(m, GUEST, m.state!.queue[0].id),
    (e: unknown) => e instanceof MatchRuleError && e.message === "It's the other GM's pick.",
  );
});
