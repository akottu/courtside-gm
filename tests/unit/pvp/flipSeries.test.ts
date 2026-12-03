// A series from the other seat (flipSeries, src/domain/pvp/pvp.ts): the guest's
// view and saved game row read "you" as the guest. Scores, wins, winner and
// home court swap; X-Factor trait events change sides.
// Sad path: n/a, a pure transform with no refusal case. Invalid input: n/a, the series always comes from the sim.
import assert from "node:assert/strict";
import { test } from "node:test";
import { flipSeries } from "@/domain/pvp/pvp";
import type { SeriesResult } from "@/domain/simulation/simulation";

const series: SeriesResult = {
  games: [
    { game: 1, userScore: 110, cpuScore: 100, userWin: true, userHomeCourt: true },
    { game: 2, userScore: 95, cpuScore: 101, userWin: false, userHomeCourt: true },
  ],
  userWins: 4,
  cpuWins: 2,
  winner: "user",
};

test("each game's scores, result and home court swap, and so do the series wins and winner", () => {
  const f = flipSeries(series);

  assert.deepEqual(f.games, [
    { game: 1, userScore: 100, cpuScore: 110, userWin: false, userHomeCourt: false },
    { game: 2, userScore: 101, cpuScore: 95, userWin: true, userHomeCourt: false },
  ]);
  assert.deepEqual([f.userWins, f.cpuWins, f.winner], [2, 4, "cpu"]);
});

test("X-Factor trait events change sides, everything else about them kept", () => {
  const xs: SeriesResult = {
    ...series,
    xfactor: [
      [
        { side: "user", playerId: 1, player: "A", trait: "Microwave", effect: "+10" },
        { side: "cpu", playerId: 2, player: "B", trait: "Glass", effect: "sat out", cancelled: true, by: "C's Coach" },
      ],
      [],
    ],
  };

  const f = flipSeries(xs);

  assert.deepEqual(f.xfactor, [
    [
      { side: "cpu", playerId: 1, player: "A", trait: "Microwave", effect: "+10" },
      { side: "user", playerId: 2, player: "B", trait: "Glass", effect: "sat out", cancelled: true, by: "C's Coach" },
    ],
    [],
  ]);
});

test("a series without X-Factor stays without it", () => {
  assert.equal("xfactor" in flipSeries(series), false);
});

test("flipping twice gives back the original series", () => {
  assert.deepEqual(flipSeries(flipSeries(series)), series);
});
