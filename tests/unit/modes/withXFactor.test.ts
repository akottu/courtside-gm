/**
 * withXFactor (src/domain/modes/xfactor.ts): adds X-Factor to a fresh draft:
 * every player who can come up for bid (the one up now, the queue, the pool)
 * gets a trait, once each.
 *
 * No sad path: nothing is refused.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMatchDraft } from "@/domain/modes/modes";
import { withXFactor } from "@/domain/modes/xfactor";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL } from "@/domain/types";
import { finishedDraft, madeUpPlayer } from "../../helpers/draft";

// ── Happy ────────────────────────────────────────────────────────────

test("the player up for bid, the queue and the pool all get a trait, and no one else", () => {
  const [up, q1, q2, p1] = [80, 81, 82, 83].map((r) => madeUpPlayer(r, ["SF"]));
  const draft = { ...finishedDraft([], []), currentPlayer: up, queue: [q1, q2], pool: [p1] };
  const d = withSeed("wx", () => withXFactor(draft));
  assert.deepEqual(Object.keys(d.xfactor!.traits).map(Number).sort(), [up, q1, q2, p1].map((p) => p.id).sort());
});

test("a fresh Standard draft keeps everything else as it was", () => {
  const fresh = withSeed("wx-fresh", () => createMatchDraft("standard", DEFAULT_POOL));
  const d = withSeed("wx-fresh", () => withXFactor(fresh));
  const { xfactor, ...rest } = d;
  assert.deepEqual(rest, fresh);
  for (const p of [...fresh.queue, ...fresh.pool, ...(fresh.currentPlayer ? [fresh.currentPlayer] : [])])
    assert.ok(xfactor!.traits[p.id], p.name);
});

test("the same seed gives the same traits", () => {
  const fresh = withSeed("wx-same", () => createMatchDraft("standard", DEFAULT_POOL));
  assert.deepEqual(
    withSeed("wx-same", () => withXFactor(fresh)).xfactor,
    withSeed("wx-same", () => withXFactor(fresh)).xfactor,
  );
});

// ── Invalid input ────────────────────────────────────────────────────

test("a player listed twice (up for bid and in the pool) gets one trait; a draft with no one gets none", () => {
  const p = madeUpPlayer(80, ["SF"]);
  const d = withSeed("wx-dup", () => withXFactor({ ...finishedDraft([], []), currentPlayer: p, pool: [p] }));
  assert.deepEqual(Object.keys(d.xfactor!.traits), [String(p.id)]);
  assert.deepEqual(withSeed("wx-none", () => withXFactor(finishedDraft([], []))).xfactor, { traits: {} });
});
