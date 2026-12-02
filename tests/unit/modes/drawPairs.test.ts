/**
 * drawPairs (src/domain/modes/packageDeal.ts): a Package Deal pool shuffled
 * (seeded) and paired up: six pairs of different players, fewer when the
 * pool is too small.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { PACKAGE_PAIRS, drawPairs } from "@/domain/modes/packageDeal";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

// ── Happy ────────────────────────────────────────────────────────────

test("six pairs of twelve different players from the pool, each with its own id", () => {
  const pairs = withSeed("dp", () => drawPairs("modern-day"));
  const inPool = new Set(getPool("modern-day").map((p) => p.id));
  assert.equal(pairs.length, PACKAGE_PAIRS);
  assert.equal(new Set(pairs.map((p) => p.id)).size, PACKAGE_PAIRS);
  const members = pairs.flatMap((p) => p.players.map((x) => x.id));
  assert.equal(new Set(members).size, 12);
  assert.ok(members.every((id) => inPool.has(id)));
});

test("the same seed draws the same pairs, and another seed different ones", () => {
  const a = withSeed("dp-same", () => drawPairs("modern-day"));
  assert.deepEqual(
    withSeed("dp-same", () => drawPairs("modern-day")),
    a,
  );
  assert.notDeepEqual(
    withSeed("dp-other", () => drawPairs("modern-day")),
    a,
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a pool of six players makes three pairs", () => {
  assert.equal(getPool("blue-chips").length, 6, "fixture: Blue Chips has six players");
  const pairs = withSeed("dp-small", () => drawPairs("blue-chips"));
  assert.equal(pairs.length, 3);
  assert.equal(new Set(pairs.flatMap((p) => p.players.map((x) => x.id))).size, 6);
});

// ── Invalid input ────────────────────────────────────────────────────

test("an unknown pool makes no pairs", () => {
  assert.deepEqual(
    withSeed("dp-bad", () => drawPairs("no-such-pool")),
    [],
  );
});
