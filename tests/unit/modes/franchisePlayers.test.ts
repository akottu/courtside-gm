/**
 * franchisePlayers (src/domain/modes/franchise.ts): every real NBA player in
 * the game, once each, at his best rating across pools (the Franchise board
 * draws from these).
 *
 * No invalid-input path: it takes no input.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers } from "@/domain/modes/franchise";
import { allPoolIds, getPool } from "@/domain/players/pools";

// ── Happy ────────────────────────────────────────────────────────────

test("each player appears once, at his best rating in any pool", () => {
  const players = franchisePlayers();
  assert.equal(new Set(players.map((p) => p.id)).size, players.length, "no one twice");
  const best = new Map<number, number>();
  for (const id of allPoolIds())
    for (const p of getPool(id)) if (p.id < 90_000) best.set(p.id, Math.max(best.get(p.id) ?? 0, p.rating));
  assert.equal(players.length, best.size, "every real pool player is in");
  for (const p of players) assert.equal(p.rating, best.get(p.id), p.name);
  assert.ok(
    Array.from(best.keys()).some(
      (id) => allPoolIds().filter((pool) => getPool(pool).some((p) => p.id === id)).length > 1,
    ),
    "fixture: some player is in more than one pool",
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("movie characters and rappers from the fun pools are left out", () => {
  const ids = new Set(franchisePlayers().map((p) => p.id));
  const fun = [...getPool("fictional-legends"), ...getPool("rappers")].filter((p) => p.id >= 90_000);
  assert.ok(fun.length > 0, "fixture: the fun pools have made-up players");
  for (const p of fun) assert.equal(ids.has(p.id), false, p.name);
});
