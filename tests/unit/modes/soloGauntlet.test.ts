/**
 * Action: the solo Gauntlet's ladder (src/domain/modes/soloGauntlet): which
 * level a round is against (soloGauntletTierIndex), and each saved round's
 * number worked out from a GM's games in order (soloGauntletRounds), which is
 * how rounds saved before Gauntlet was rated get rated against the right level.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SOLO_GAUNTLET_TIERS, soloGauntletRounds, soloGauntletTierIndex } from "@/domain/modes/soloGauntlet";

const level = (round: number) => SOLO_GAUNTLET_TIERS[soloGauntletTierIndex(round)].difficulty;

// ── Happy ────────────────────────────────────────────────────────────

test("five rounds at each level from Rookie, then Legend from round 31 on", () => {
  assert.equal(level(1), "rookie");
  assert.equal(level(5), "rookie");
  assert.equal(level(6), "pro");
  assert.equal(level(30), "hall-of-fame");
  assert.equal(level(31), "legend");
  assert.equal(level(500), "legend");
});

test("a win moves the run up a round; a loss ends it and the next game is round 1", () => {
  const w = { user_won: true };
  const l = { user_won: false };
  assert.deepEqual(soloGauntletRounds([w, w, l, w, l, l]), [1, 2, 3, 1, 2, 1]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("no games: no rounds", () => {
  assert.deepEqual(soloGauntletRounds([]), []);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a round of 0 or below counts as the first level, never past the list", () => {
  assert.equal(level(0), "rookie");
  assert.equal(level(-3), "rookie");
});
