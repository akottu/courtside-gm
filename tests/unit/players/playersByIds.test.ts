// Rebuilding a stored draft pool from its player ids (playersByIds,
// src/domain/players/pools.ts): a Beat my lineup challenge stores the ten ids, and the
// taker's draft needs the same players, as the pool has them. Since the newer pools,
// many of their players aren't in players.json, so the pool's own data comes first.
import assert from "node:assert/strict";
import { test } from "node:test";
import playersData from "@/content/players.json";
import { getPool, playersByIds } from "@/domain/players/pools";
import type { Player } from "@/domain/types";

const inPlayersJson = new Set((playersData as Player[]).map((p) => p.id));

// ── Happy ────────────────────────────────────────────────────────────

test("ten players of a pool come back as the pool has them, in the order given", () => {
  const ten = getPool("modern-day").slice(0, 10);
  const ids = ten.map((p) => p.id).reverse();
  assert.deepEqual(playersByIds("modern-day", ids), [...ten].reverse());
});

test("a player in the pool but not in players.json is found", () => {
  const missing = getPool("modern-day").find((p) => !inPlayersJson.has(p.id));
  assert.ok(missing, "fixture: modern-day has a player who isn't in players.json");
  assert.deepEqual(playersByIds("modern-day", [missing.id]), [missing]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("an id the pool doesn't have falls back to players.json", () => {
  const poolIds = new Set(getPool("modern-day").map((p) => p.id));
  const outside = (playersData as Player[]).find((p) => !poolIds.has(p.id));
  assert.ok(outside, "fixture: someone in players.json isn't in modern-day");
  assert.deepEqual(playersByIds("modern-day", [outside.id]), [outside]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an id found nowhere is left out, and a pool that doesn't exist uses players.json only", () => {
  const known = (playersData as Player[])[0];
  assert.deepEqual(playersByIds("modern-day", [-1, known.id]).length, 1);
  assert.deepEqual(playersByIds("no-such-pool", [known.id]), [known]);
  assert.deepEqual(playersByIds("modern-day", []), []);
});
