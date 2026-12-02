/**
 * pickLotPlayer (src/domain/modes/franchise.ts): someone new for a Franchise
 * board spot of this tier, rated 72 or more, not anyone already on the board.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, pickLotPlayer, tierOf, type LotTier } from "@/domain/modes/franchise";

const of = (tier: LotTier) => franchisePlayers().filter((p) => tierOf(p.rating) === tier && p.rating >= 72);

// ── Happy ────────────────────────────────────────────────────────────

test("the draw picks among the tier's players: the lowest draw the first, the highest the last", () => {
  const stars = of("star");
  assert.equal(pickLotPlayer("star", new Set(), () => 0)?.id, stars[0].id);
  assert.equal(pickLotPlayer("star", new Set(), () => 0.999999)?.id, stars[stars.length - 1].id);
});

test("every tier's pick is a player of that tier", () => {
  for (const tier of ["star", "starter", "role", "bench"] as LotTier[])
    for (const r of [0, 0.3, 0.7, 0.99]) {
      const p = pickLotPlayer(tier, new Set(), () => r);
      assert.ok(p, `${tier} at ${r}`);
      assert.equal(tierOf(p.rating), tier, `${p.name} (${p.rating}) for ${tier}`);
    }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a player already on the board is never picked again", () => {
  const stars = of("star");
  const onBoard = new Set([stars[0].id]);
  assert.equal(pickLotPlayer("star", onBoard, () => 0)?.id, stars[1].id);
});

test("a bench pick is never rated under 72", () => {
  const bench = of("bench");
  const all = franchisePlayers().filter((p) => tierOf(p.rating) === "bench");
  assert.ok(
    all.some((p) => p.rating < 72),
    "fixture: some real players are rated under 72",
  );
  for (let i = 0; i < bench.length; i++) {
    const p = pickLotPlayer("bench", new Set(), () => i / bench.length);
    assert.ok(p && p.rating >= 72, `${p?.name} ${p?.rating}`);
  }
});

test("with every player of the tier on the board, there's no one to pick", () => {
  const onBoard = new Set(of("star").map((p) => p.id));
  assert.equal(
    pickLotPlayer("star", onBoard, () => 0.5),
    null,
  );
});

// ── Invalid input ────────────────────────────────────────────────────

test("a tier that doesn't exist has no one to pick", () => {
  assert.equal(
    pickLotPlayer("legend" as LotTier, new Set(), () => 0.5),
    null,
  );
});
