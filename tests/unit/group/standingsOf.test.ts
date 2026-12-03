// A Gauntlet's standings in either format (standingsOf, src/domain/pvp/groupGauntlet.ts;
// the Your Games list shows each GM's place from it).
// Sad path: n/a, it chooses a format; no refusal case. Invalid input: n/a, it takes only stored GauntletState.
import assert from "node:assert/strict";
import { test } from "node:test";
import { standingsOf, type GauntletState } from "@/domain/pvp/groupGauntlet";
import { eliminationField, gauntletEntry } from "../../helpers/pvp";
import { entryWith } from "../../helpers/corePvp";

test("elimination: GMs still in rank by the last closed round's score, so the open round's scores don't leak", () => {
  const g = eliminationField(3);
  // Round 3 is open: rounds 1 and 2 are closed. u0 has already scored 99 in round 3.
  const state: GauntletState = {
    ...g,
    players: [
      entryWith("u0", [{ score: 80 }, { score: 79 }, { score: 99 }]),
      entryWith("u1", [{ score: 82 }, { score: 81 }]),
      { ...entryWith("u2", [{ score: 70 }]), status: "out", outRound: 1 },
    ],
    elimination: {
      ...g.elimination!,
      round: 3,
      results: [
        { round: 1, out: ["u2"], forfeit: false, tie: false },
        { round: 2, out: [], forfeit: false, tie: true },
      ],
    },
  };

  assert.deepEqual(
    standingsOf(state).map((s) => [s.userId, s.place]),
    [
      ["u1", 1],
      ["u0", 2],
      ["u2", 3],
    ],
  );
});

test("legacy: rounds cleared decide the order", () => {
  const state: GauntletState = {
    rounds: [],
    deadline: null,
    players: [gauntletEntry("out-r2", [{}, { won: false }]), gauntletEntry("out-r4", [{}, {}, {}, { won: false }])],
  };

  assert.deepEqual(
    standingsOf(state).map((s) => s.userId),
    ["out-r4", "out-r2"],
  );
});
