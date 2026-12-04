// How many games a player has played in a mode (playsIn,
// src/domain/progression/modeUnlocks.ts): its CPU games (games.mode, "cpu" for
// Standard) or its rated games (ratings.format), whichever is more. A mode's
// count opens the modes after it, so a wrong count opens or holds back a mode.
import assert from "node:assert/strict";
import { test } from "node:test";
import { modeUnlock, playsIn, type ModePlays } from "@/domain/progression/modeUnlocks";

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

test("The Cut has no games to count, whatever is saved or rated under its ids", () => {
  const p = plays({ "group-gauntlet": 8, gauntlet: 8 }, { "group-gauntlet": 8, gauntlet: 8 });
  assert.equal(playsIn(p, modeUnlock("group-gauntlet")), 0);
});

// ── Invalid input ────────────────────────────────────────────────────

test("no mode (an id not on the ladder) has 0 games, even with games saved under that id", () => {
  assert.equal(playsIn(plays({ "perfect-team": 5 }, { "perfect-team": 5 }), modeUnlock("perfect-team")), 0);
  assert.equal(playsIn(plays({ cpu: 5 }), undefined), 0);
});
