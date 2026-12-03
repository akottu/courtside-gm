/**
 * franchisePlayers (src/domain/modes/franchise.ts): every real NBA player
 * version in the game ("2009 Kobe Bryant"), once each, at that version's best
 * rating across pools (the Franchise board draws from these).
 *
 * No invalid-input path: it takes no input.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, versionKey } from "@/domain/modes/franchise";
import { allPoolIds, getPool, getPoolEntries } from "@/domain/players/pools";
import { poolEntryToPlayer } from "@/domain/types";

// ── Happy ────────────────────────────────────────────────────────────

test("each player version in any pool appears once, at its highest rating in the pools", () => {
  const players = franchisePlayers();
  assert.equal(new Set(players.map(versionKey)).size, players.length, "no version twice");
  const best = new Map<string, number>();
  const pools = new Map<string, number>();
  // Every entry, before a pool's own one-version-per-player pick (getPool).
  for (const id of allPoolIds())
    for (const p of getPoolEntries(id).map(poolEntryToPlayer))
      if (p.id < 90_000) {
        best.set(versionKey(p), Math.max(best.get(versionKey(p)) ?? 0, p.rating));
        pools.set(versionKey(p), (pools.get(versionKey(p)) ?? 0) + 1);
      }
  assert.equal(players.length, best.size, "every real pool player version is in");
  for (const p of players) assert.equal(p.rating, best.get(versionKey(p)), `${p.season} ${p.name}`);
  assert.ok(
    Array.from(pools.values()).some((n) => n > 1),
    "fixture: some version is in more than one pool",
  );
  assert.ok(
    players.some((p, i) => players.some((q, j) => j !== i && q.id === p.id)),
    "fixture: some player has more than one version",
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("movie characters and rappers from the fun pools are left out", () => {
  const ids = new Set(franchisePlayers().map((p) => p.id));
  const fun = [...getPool("fictional-legends"), ...getPool("rappers")].filter((p) => p.id >= 90_000);
  assert.ok(fun.length > 0, "fixture: the fun pools have made-up players");
  for (const p of fun) assert.equal(ids.has(p.id), false, p.name);
});
