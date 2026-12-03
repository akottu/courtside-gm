// Legacy Gauntlet standings (withRound, closeEntry and gauntletStandings,
// src/domain/pvp/groupGauntlet.ts): rounds cleared, then games won in the
// series lost, then the team edge; groups from before Nov 25 2026.
import assert from "node:assert/strict";
import { test } from "node:test";
import { closeEntry, GAUNTLET_ROUNDS, gauntletStandings, withRound } from "@/domain/pvp/groupGauntlet";
import { gauntletEntry as entry } from "../../helpers/pvp";

const win = {};

test("standings rank rounds cleared, then games won in the series lost, then the team edge; a forfeit last", () => {
  const players = [
    entry("out-r3-2wins", [win, win, { won: false, userWins: 2, cpuWins: 4, gap: 1 }]),
    entry("out-r3-3wins", [win, win, { won: false, userWins: 3, cpuWins: 4, gap: -5 }]),
    entry("out-r3-2wins-bigger-edge", [win, win, { won: false, userWins: 2, cpuWins: 4, gap: 3 }]),
    entry("out-r5", [win, win, win, win, { won: false, userWins: 0, cpuWins: 4 }]),
    entry(
      "cleared-7-lost-3",
      Array.from({ length: 7 }, (_, i) => (i < 3 ? { cpuWins: 1 } : { cpuWins: 0 })),
    ),
    entry(
      "cleared-7-lost-5",
      Array.from({ length: 7 }, (_, i) => (i < 5 ? { cpuWins: 1 } : { cpuWins: 0 })),
    ),
    closeEntry(entry("timed-out-r3", [win, win])),
  ];

  const order = gauntletStandings(players).map((s) => s.userId);

  assert.deepEqual(order, [
    "cleared-7-lost-3",
    "cleared-7-lost-5",
    "out-r5",
    "out-r3-3wins",
    "out-r3-2wins-bigger-edge",
    "out-r3-2wins",
    "timed-out-r3",
  ]);
});

test("a forfeit ranks below anyone who played that round, even a GM swept with a worse team", () => {
  const swept = entry("swept-r3", [win, win, { won: false, userWins: 0, cpuWins: 4, gap: -5 }]);
  const forfeit = closeEntry(entry("timed-out-r3", [win, win]));

  const order = gauntletStandings([forfeit, swept]).map((s) => s.userId);

  assert.deepEqual(order, ["swept-r3", "timed-out-r3"]);
});

test("exactly equal runs share a place", () => {
  const tied = gauntletStandings([
    entry("a", [{ won: false, userWins: 1, cpuWins: 4, gap: 2 }]),
    entry("b", [{ won: false, userWins: 1, cpuWins: 4, gap: 2 }]),
    entry("c", [{ won: false, userWins: 0, cpuWins: 4, gap: 2 }]),
  ]);

  assert.deepEqual(
    tied.map((t) => t.place),
    [1, 1, 3],
  );
});

const won = (round: number) => ({ round, won: true, userWins: 4, cpuWins: 1, gap: 0 });

test("winning a round before the last keeps a GM playing", () => {
  const next = withRound(entry("p", [win]), won(2));

  assert.equal(next.status, "playing");
});

test("winning the last round clears the Gauntlet", () => {
  const before = entry(
    "c",
    Array.from({ length: GAUNTLET_ROUNDS - 1 }, () => win),
  );

  assert.equal(withRound(before, won(GAUNTLET_ROUNDS)).status, "cleared");
});

test("losing a round puts a GM out", () => {
  const next = withRound(entry("o", [win]), { round: 2, won: false, userWins: 1, cpuWins: 4, gap: 0 });

  assert.equal(next.status, "out");
});

test("replaying a round's log replaces the old line rather than adding a second", () => {
  const e = entry("re", [win, win]);

  const next = withRound(e, { round: 2, won: false, userWins: 3, cpuWins: 4, gap: 0 });

  assert.equal(next.log.length, 2);
  assert.equal(next.log[1].won, false);
  assert.equal(next.status, "out");
});

test("at the deadline, a GM still climbing goes out in the round they were on, as a forfeit", () => {
  const closed = closeEntry(entry("late", [win, win]));

  assert.equal(closed.status, "out");
  assert.deepEqual([closed.log.at(-1)!.round, closed.log.at(-1)!.forfeit], [3, true]);
});

test("closing a run that is already over changes nothing", () => {
  const out = entry("done", [{ won: false, userWins: 2, cpuWins: 4 }]);

  assert.deepEqual(closeEntry(out), out);
});
