/**
 * Action: how many players a pool needs for a game of a mode against the CPU
 * (poolPlayersNeeded, src/domain/modes/poolNeeds.ts): enough to fill every
 * side's roster. /play/cpu greys out pools below it and its "Random" pick
 * only draws pools that meet it.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import { createMatchDraft, GAME_MODES } from "@/domain/modes/modes";
import { GM_ROSTER_SIZE } from "@/domain/modes/fullGm";
import { poolSize } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE } from "@/domain/types";

/** Players a game of this mode really deals from a big pool (a Package Deal or Give and Take pair is two). */
function dealt(modeId: (typeof GAME_MODES)[number]["id"]): number {
  const d = withSeed(`needed-${modeId}`, () => createMatchDraft(modeId, "all-decades"));
  return d.packages || d.giveTake ? Object.keys(d.packages ?? d.giveTake!.pairs).length * 2 : d.pool.length;
}

// ── Happy path ────────────────────────────────────────────────────────────────

test("each mode needs exactly the players a game of it deals from a big pool", () => {
  for (const m of GAME_MODES) {
    assert.equal(poolPlayersNeeded(m.id), dealt(m.id), m.id);
  }
});

// ── Sad path: a pool that's big enough for some modes and not others ────────

test("a 15-player pool is enough for a 5-a-side game but too small for Full GM, which then can't fill both rosters", () => {
  const pool = "goat-debate";
  assert.equal(poolSize(pool), 15, "starting state: goat-debate has 15 players");

  assert.ok(poolSize(pool) >= poolPlayersNeeded("standard"));
  assert.ok(poolSize(pool) < poolPlayersNeeded("full-gm"));
  const d = withSeed("needed-small", () => createMatchDraft("full-gm", pool));
  assert.ok(d.pool.length < 2 * GM_ROSTER_SIZE, "the dealt pool can't fill two 13-man rosters");
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown, empty or wrongly cased mode id gets a 5-a-side game's need", () => {
  for (const id of ["no-such-mode", "", "Full-GM", "PACKAGE-DEAL", " blacktop"]) {
    assert.equal(poolPlayersNeeded(id), 2 * ROSTER_SIZE, JSON.stringify(id));
  }
});
