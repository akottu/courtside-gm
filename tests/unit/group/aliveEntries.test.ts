// The GMs still in an elimination Gauntlet (aliveEntries, src/domain/pvp/groupGauntlet.ts):
// those still playing; out and winner excluded.
// Invalid input: n/a, it takes only the server's stored GauntletState.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aliveEntries } from "@/domain/pvp/groupGauntlet";
import { eliminationField } from "../../helpers/pvp";

test("GMs still playing are alive; those out are not", () => {
  const g = eliminationField(4);
  const players = g.players.map((p, i) => (i === 1 ? { ...p, status: "out" as const, outRound: 1 } : p));

  assert.deepEqual(
    aliveEntries({ ...g, players }).map((p) => p.userId),
    ["u0", "u2", "u3"],
  );
});

test("once the Gauntlet is won, nobody is alive: the winner is cleared, the rest out", () => {
  const g = eliminationField(2);
  const players = [
    { ...g.players[0], status: "cleared" as const },
    { ...g.players[1], status: "out" as const },
  ];

  assert.deepEqual(aliveEntries({ ...g, players }), []);
});
