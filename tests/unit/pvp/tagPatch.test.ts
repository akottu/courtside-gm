// Franchise Tag's tags in a head-to-head match (nominatePatch, autoNominatePatch in
// src/domain/pvp/pvpEngine.ts): the host tags, then the guest, then the bidding starts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { autoNominatePatch, MatchRuleError, nominatePatch } from "@/domain/pvp/pvpEngine";
import { apply, GUEST, HOST } from "../../helpers/pvp";
import { modeMatch } from "../../helpers/corePvp";

// ── Happy ───────────────────────────────────────────────────────────

test("the host tags, the guest tags, and the first player comes up for bids", () => {
  let m = modeMatch("ft-h2h", "franchise-tag");
  assert.equal(m.state!.phase, "nominating");
  const [a, b] = [m.state!.queue[1].id, m.state!.queue[2].id];
  m = apply(m, nominatePatch(m, HOST, a));
  m = apply(m, nominatePatch(m, GUEST, b));
  assert.deepEqual(m.state!.tags, { user: a, cpu: b });
  assert.equal(m.state!.phase, "bidding");
});

test("out of time, the best player on the board is tagged for the GM on the clock", () => {
  const m = modeMatch("ft-h2h-timeout", "franchise-tag");
  const best = [...m.state!.queue].sort((x, y) => y.rating - x.rating)[0];
  assert.equal(autoNominatePatch(m).state!.tags!.user, best.id);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the guest can't tag before the host", () => {
  const m = modeMatch("ft-h2h-wrong", "franchise-tag");
  assert.throws(
    () => nominatePatch(m, GUEST, m.state!.queue[0].id),
    (e: unknown) => e instanceof MatchRuleError && e.message === "It's the other GM's turn to tag.",
  );
});
