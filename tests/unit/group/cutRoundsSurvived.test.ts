/**
 * Action: the rounds of The Cut a GM got through (cutRoundsSurvived,
 * src/domain/pvp/groupGauntlet.ts), which The Cut pays coins by when it ends
 * (src/server/groupGauntletServer.ts) and the standings show. Every closed
 * round for the last one standing (a dead-even tie where nobody went out
 * counts), every round before the one he went out in otherwise.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cutRoundsSurvived, type GauntletEntry, type GauntletState } from "@/domain/pvp/groupGauntlet";

/** Eight GMs, `closed` rounds closed; round 3 (if closed) a dead-even tie. */
const cut = (closed: number) =>
  ({
    rounds: [],
    players: [],
    deadline: null,
    elimination: {
      round: closed + 1,
      roundHours: 24,
      randomPools: true,
      field: 8,
      results: Array.from({ length: closed }, (_, i) => ({ round: i + 1, out: [], forfeit: false, tie: i === 2 })),
    },
  }) as unknown as GauntletState;

const gm = (status: GauntletEntry["status"], outRound?: number): GauntletEntry => ({
  userId: "u",
  name: "u",
  cpu: false,
  status,
  inRound: null,
  log: [],
  outRound,
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("the last one standing survived every closed round, the tied one included", () => {
  assert.equal(cutRoundsSurvived(cut(7), gm("cleared")), 7);
});

test("a GM still in survived every round closed so far", () => {
  assert.equal(cutRoundsSurvived(cut(3), gm("playing")), 3);
});

test("a GM out in round 5 survived the four before it", () => {
  assert.equal(cutRoundsSurvived(cut(7), gm("out", 5)), 4);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a GM out in round 1 survived none", () => {
  assert.equal(cutRoundsSurvived(cut(7), gm("out", 1)), 0);
});

test("before any round has closed, nobody has survived one", () => {
  assert.equal(cutRoundsSurvived(cut(0), gm("playing")), 0);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a GM out with no round recorded counts as out in round 1: none survived", () => {
  assert.equal(cutRoundsSurvived(cut(7), gm("out")), 0);
});

test("a game from before eliminations (no rounds closed) counts none", () => {
  const legacy = { rounds: [], players: [], deadline: null } as unknown as GauntletState;
  assert.equal(cutRoundsSurvived(legacy, gm("cleared")), 0);
});
