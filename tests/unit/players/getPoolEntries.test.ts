/**
 * Action: a pool's raw cards, every version of a player included (getPoolEntries,
 * used by the Collection Book and the daily themes), unlike getPool's one per player.
 *
 * Invalid input is the sad path: an unknown id has no cards.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { getPoolEntries } from "@/domain/players/pools";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a pool's cards include both versions of a player with two cards", () => {
  const entries = getPoolEntries("2020s-stars");
  const counts = new Map<number, number>();
  for (const e of entries) counts.set(e.playerId, (counts.get(e.playerId) ?? 0) + 1);
  const twice = Array.from(counts.entries()).find(([, n]) => n > 1);
  assert.ok(twice, "a player has two cards");
  const cards = entries.filter((e) => e.playerId === twice[0]);
  assert.notEqual(cards[0].entryId, cards[1].entryId);
});

test("a pool's cards are exactly its content file", () => {
  const file = JSON.parse(readFileSync(join(process.cwd(), "src/content/pools/clutch.json"), "utf8"));
  assert.deepEqual(getPoolEntries("clutch"), file);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("an unknown pool, and the Legends meta-pool, have no cards", () => {
  assert.deepEqual(getPoolEntries("no-such-pool"), []);
  assert.deepEqual(getPoolEntries("legends"), []);
});
