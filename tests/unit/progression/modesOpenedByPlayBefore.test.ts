// The modes a player had opened by play before December 10, 2026, when modes
// started costing coins as well as games (modesOpenedByPlayBefore,
// src/domain/progression/modeUnlocks.ts): what keepEarnedModes keeps open for
// them, counted by the old ladder (LEGACY_AFTER) and the old way of counting.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODE_UNLOCK_GAMES, modesOpenedByPlayBefore, type ModePlays } from "@/domain/progression/modeUnlocks";

const N = MODE_UNLOCK_GAMES;
const kept = (saved: Record<string, number>, rated: Record<string, number> = {}, gauntletRuns = 0) =>
  modesOpenedByPlayBefore({ saved, rated, gauntletRuns } as ModePlays).sort();

// ── Happy ────────────────────────────────────────────────────────────

test("five Standard games had opened the three modes after Standard, and only those", () => {
  assert.deepEqual(kept({ cpu: N }), ["blacktop", "deficit", "mystery"]);
});

test("the old ladder is the one kept: Blacktop games had opened Gauntlet, Nomination games Sealed List", () => {
  assert.deepEqual(kept({ blacktop: N }), ["full-gm", "gauntlet", "one-man-show"]);
  assert.ok(kept({}, { nomination: N }).includes("sealed-list"));
});

test("Gauntlet rounds counted as games then: five saved rounds had opened Playoff Run and Cinderella", () => {
  assert.deepEqual(kept({ gauntlet: N }), ["cinderella", "playoff-run"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("one game short of five had opened nothing", () => {
  assert.deepEqual(kept({ cpu: N - 1, blacktop: N - 1 }, { mystery: N - 1 }), []);
});

test("finished Gauntlet runs alone (the new count) keep nothing: the old rules didn't count them", () => {
  assert.deepEqual(kept({}, {}, 50), []);
});

// ── Invalid input ────────────────────────────────────────────────────

test("games in unknown modes, or saved under a 'standard' key, keep nothing", () => {
  assert.deepEqual(kept({ "not-a-mode": 99, standard: 99 }, { "not-a-mode": 99 }), []);
});
