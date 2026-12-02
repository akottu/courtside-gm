// Recording a played elimination round on a GM's entry (withEliminationRound,
// src/domain/pvp/groupGauntlet.ts). Unlike the legacy withRound it never
// changes whether they're in: only closing the round does that.
// Sad path: n/a, no refusal case. Invalid input: n/a, it takes only stored entries and the server's own log line.
import assert from "node:assert/strict";
import { test } from "node:test";
import { withEliminationRound, type GauntletRoundLog } from "@/domain/pvp/groupGauntlet";
import { entryWith } from "../../helpers/corePvp";

const line = (round: number, score: number): GauntletRoundLog => ({
  round,
  won: true,
  userWins: 0,
  cpuWins: 0,
  gap: 0,
  score,
  moneyLeft: 1,
});

test("a played round is added to the log in round order, and the GM's open draft is closed", () => {
  const e = { ...entryWith("u0", [{ score: 80 }]), inRound: 2 };

  const next = withEliminationRound(e, line(2, 85));

  assert.deepEqual(
    next.log.map((l) => [l.round, l.score]),
    [
      [1, 80],
      [2, 85],
    ],
  );
  assert.equal(next.inRound, null);
  assert.equal(next.status, "playing");
});

test("recording the same round again replaces its line instead of adding a second one", () => {
  const e = withEliminationRound(entryWith("u0", [{ score: 80 }]), line(2, 70));

  const next = withEliminationRound(e, line(2, 90));

  assert.deepEqual(
    next.log.map((l) => [l.round, l.score]),
    [
      [1, 80],
      [2, 90],
    ],
  );
});

test("a line arriving out of order still lands in round order", () => {
  const e = entryWith("u0", [{ score: 80 }, { score: 81 }, { score: 82 }]);

  const next = withEliminationRound({ ...e, log: e.log.filter((l) => l.round !== 2) }, line(2, 99));

  assert.deepEqual(
    next.log.map((l) => l.round),
    [1, 2, 3],
  );
});

test("a forfeit line doesn't put the GM out by itself (closing the round does)", () => {
  const next = withEliminationRound(entryWith("u0"), { ...line(1, 0), won: false, forfeit: true });

  assert.equal(next.status, "playing");
});
