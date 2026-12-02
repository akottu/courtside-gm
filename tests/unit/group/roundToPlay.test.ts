// Which Gauntlet round a GM may play now (roundToPlay, src/domain/pvp/groupGauntlet.ts):
// the server refuses a draft for any other round, and the CPU seats and the
// screen use it too. Both formats: elimination (rounds move together) and legacy
// (each GM climbs on their own). Invalid input: n/a, it takes only the server's stored GauntletState.
import assert from "node:assert/strict";
import { test } from "node:test";
import { roundToPlay, type GauntletState } from "@/domain/pvp/groupGauntlet";
import { eliminationField, eliminationScores, gauntletEntry } from "../../helpers/pvp";
import { entryWith } from "../../helpers/corePvp";

/** An elimination Gauntlet in round 3, with u0 and u1 still in and u2 out in round 1. */
function inRound3(): GauntletState {
  const g = eliminationField(3);
  return {
    ...g,
    players: [
      entryWith("u0", [{ score: 80 }, { score: 81 }]),
      entryWith("u1", [{ score: 82 }, { score: 79 }]),
      { ...entryWith("u2", [{ score: 70 }]), status: "out", outRound: 1 },
    ],
    elimination: { ...g.elimination!, round: 3 },
  };
}
const legacy = (players: GauntletState["players"]): GauntletState => ({ rounds: [], players, deadline: null });

// ── Happy ───────────────────────────────────────────────────────────

test("elimination: a GM still in who hasn't played the open round plays it", () => {
  const g = inRound3();

  assert.equal(roundToPlay(g, g.players[0]), 3);
});

test("legacy: a GM who has cleared two rounds plays round 3, whatever round anyone else is on", () => {
  const g = legacy([gauntletEntry("a", [{}, {}]), gauntletEntry("b", [{}, {}, {}, {}])]);

  assert.equal(roundToPlay(g, g.players[0]), 3);
  assert.equal(roundToPlay(g, g.players[1]), 5);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("elimination: a GM who has already played the open round has nothing to play", () => {
  const g = eliminationScores(inRound3(), { u1: [84, 2] });

  assert.equal(roundToPlay(g, g.players[1]), null);
});

test("elimination: a GM who is out has nothing to play", () => {
  const g = inRound3();

  assert.equal(roundToPlay(g, g.players[2]), null);
});

test("legacy: a GM who lost a series, or cleared all seven rounds, has nothing to play", () => {
  const out = gauntletEntry("out", [{}, { won: false }]);
  const cleared = gauntletEntry(
    "cleared",
    Array.from({ length: 7 }, () => ({})),
  );

  assert.equal(roundToPlay(legacy([out, cleared]), out), null);
  assert.equal(roundToPlay(legacy([out, cleared]), cleared), null);
});
