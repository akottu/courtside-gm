// Which pools open a mode for anyone (poolOpensMode, src/domain/progression/modeUnlocks.ts):
// family pools are always drafted as package deals. Both the mode's page (ModeGate) and
// the server's game save (src/server/gameSave.ts) let a locked mode through on it, so a
// wrong answer either locks a family pool's game or opens Package Deal on any pool.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FAMILY_POOLS } from "@/domain/players/families";
import { poolOpensMode } from "@/domain/progression/modeUnlocks";

// ── Happy ────────────────────────────────────────────────────────────

test("every family pool opens Package Deal", () => {
  assert.ok(FAMILY_POOLS.size > 0);
  for (const pool of Array.from(FAMILY_POOLS)) assert.equal(poolOpensMode("package-deal", pool), true, pool);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a pool that isn't a family pool doesn't open Package Deal", () => {
  for (const pool of ["modern-day", "all-time", "fan-favorites"]) {
    assert.equal(poolOpensMode("package-deal", pool), false, pool);
  }
});

test("a family pool opens no other mode", () => {
  const family = Array.from(FAMILY_POOLS)[0];
  for (const mode of ["standard", "blacktop", "downhill", "falling-price"]) {
    assert.equal(poolOpensMode(mode, family), false, mode);
  }
});

// ── Invalid ──────────────────────────────────────────────────────────

test("no pool (null), an empty pool or a built-in object name opens nothing", () => {
  for (const pool of [null, "", "constructor", "toString"]) {
    assert.equal(poolOpensMode("package-deal", pool), false, String(pool));
  }
});
