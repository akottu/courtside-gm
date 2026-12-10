// How many games a player has played in a mode (playsIn,
// src/domain/progression/modeUnlocks.ts): its CPU games (games.mode, "cpu" for
// Standard) or its rated games (ratings.format), whichever is more; a solo
// Gauntlet counts its finished runs. A mode's count puts the modes after it on
// sale, so a wrong count offers or holds back a mode.
import assert from "node:assert/strict";
import { test } from "node:test";
import { modeUnlock, playsIn, playsWord, type ModePlays } from "@/domain/progression/modeUnlocks";

const plays = (saved: Record<string, number>, rated: Record<string, number> = {}): ModePlays => ({ saved, rated });

// ── Happy ────────────────────────────────────────────────────────────

test("Standard counts the games saved against the CPU (mode cpu) and its rated games under standard", () => {
  assert.equal(playsIn(plays({ cpu: 4 }), modeUnlock("standard")), 4);
  assert.equal(playsIn(plays({}, { standard: 6 }), modeUnlock("standard")), 6);
});

test("a mode's count is the larger of its CPU and rated games, not their sum", () => {
  assert.equal(playsIn(plays({ blacktop: 3 }, { blacktop: 2 }), modeUnlock("blacktop")), 3);
  assert.equal(playsIn(plays({ blacktop: 2 }, { blacktop: 7 }), modeUnlock("blacktop")), 7);
});

test("a Gauntlet's plays are called runs, every other mode's games (playsWord)", () => {
  assert.deepEqual(
    [playsWord("gauntlet", 5), playsWord("gauntlet", 1), playsWord("standard", 5), playsWord("blacktop", 1)],
    ["runs", "run", "games", "game"],
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a player with nothing played has 0 games in every mode", () => {
  assert.equal(playsIn(plays({}), modeUnlock("standard")), 0);
  assert.equal(playsIn(plays({}), modeUnlock("downhill")), 0);
});

test("other modes' games don't count: Standard's CPU games aren't Blacktop's, and a 'standard' saved mode isn't Standard's", () => {
  const p = plays({ cpu: 9, standard: 9, mystery: 9 }, { mystery: 9 });
  assert.equal(playsIn(p, modeUnlock("blacktop")), 0);
  // Standard's saved games are under "cpu": a "standard" key in saved games isn't counted.
  assert.equal(playsIn(plays({ standard: 9 }), modeUnlock("standard")), 0);
});

test("The Cut counts its rated games (the group 'gauntlet' rating), not anything saved", () => {
  assert.equal(playsIn(plays({ "group-gauntlet": 8, gauntlet: 8 }, { gauntlet: 3 }), modeUnlock("group-gauntlet")), 3);
  assert.equal(playsIn(plays({}, { "group-gauntlet": 8 }), modeUnlock("group-gauntlet")), 0);
});

test("a solo Gauntlet counts its finished runs, not its rounds or The Cut's rating", () => {
  const p: ModePlays = { saved: { gauntlet: 12 }, rated: { gauntlet: 9, "solo-gauntlet": 12 }, gauntletRuns: 2 };
  assert.equal(playsIn(p, modeUnlock("gauntlet")), 2);
  assert.equal(playsIn(plays({ gauntlet: 12 }), modeUnlock("gauntlet")), 0);
});

test("no mode (Standard has no mode before it) is counted in games", () => {
  assert.equal(playsWord(null, 2), "games");
});

// ── Invalid input ────────────────────────────────────────────────────

test("no mode (an id not on the ladder) has 0 games, even with games saved under that id", () => {
  assert.equal(playsIn(plays({ "perfect-team": 5 }, { "perfect-team": 5 }), modeUnlock("perfect-team")), 0);
  assert.equal(playsIn(plays({ cpu: 5 }), undefined), 0);
});
