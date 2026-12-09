/**
 * simulateSeries: a Standard best-of-7 between two five-man rosters.
 *
 * No sad path: a series sim refuses nothing; any two rosters play until one
 * side has four wins. Invalid input is two empty rosters (tested).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { withSeed } from "@/domain/rng";
import { luckWinProbability } from "@/domain/simulation/luck";
import {
  GAUNTLET_NOISE_SCALE,
  SERIES_GAMES,
  WINS_TO_TAKE_SERIES,
  simulateSeries,
} from "@/domain/simulation/simulation";
import { seeds } from "../../helpers/draft";
import { naturalFive } from "../../helpers/coreSim";

const winRate = (results: { winner: string }[]) => results.filter((r) => r.winner === "user").length / results.length;

// ── Happy ────────────────────────────────────────────────────────────

test("a series stops the game a side reaches four wins, never past seven", () => {
  const user = naturalFive(81);
  const cpu = naturalFive(80);
  const lengths = new Set<number>();
  for (const s of seeds("ss-len", 60)) {
    const r = withSeed(s, () => simulateSeries(user, cpu));
    lengths.add(r.games.length);
    assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES, s);
    assert.ok(Math.min(r.userWins, r.cpuWins) < WINS_TO_TAKE_SERIES, s);
    assert.equal(r.userWins + r.cpuWins, r.games.length, s);
    assert.ok(r.games.length <= SERIES_GAMES, s);
    assert.equal(r.userWins, r.games.filter((g) => g.userWin).length, s);
    assert.equal(r.games[r.games.length - 1].userWin, r.winner === "user", `${s}: the last game decides it`);
    assert.equal(r.winner, r.userWins === WINS_TO_TAKE_SERIES ? "user" : "cpu", s);
  }
  assert.ok(lengths.has(4) && lengths.has(7), `series lengths seen: ${Array.from(lengths)}`);
});

test("one win needed (Cinderella's single game): the series is one game, 1-0", () => {
  const user = naturalFive(81);
  const cpu = naturalFive(80);
  let upsets = 0;
  for (const s of seeds("ss-one", 200)) {
    const r = withSeed(s, () => simulateSeries(user, cpu, undefined, `one-${s}`, { winsNeeded: 1 }));
    assert.equal(r.games.length, 1);
    assert.equal(r.userWins + r.cpuWins, 1);
    assert.equal(r.winner, r.games[0].userWin ? "user" : "cpu");
    if (r.winner === "cpu") upsets++;
  }
  // One game is closer to a coin flip than a series: the weaker five wins a real share.
  assert.ok(upsets > 40, `upsets ${upsets}/200`);
});

test("home court runs 2-2-1-1-1: the user hosts games 1, 2, 5 and 7", () => {
  const user = naturalFive(80);
  const cpu = naturalFive(80);
  const seven = seeds("ss-home", 60)
    .map((s) => withSeed(s, () => simulateSeries(user, cpu)))
    .find((r) => r.games.length === SERIES_GAMES);
  assert.ok(seven, "a seven-game series among the seeds");
  assert.deepEqual(
    seven.games.map((g) => [g.game, g.userHomeCourt]),
    [
      [1, true],
      [2, true],
      [3, false],
      [4, false],
      [5, true],
      [6, false],
      [7, true],
    ],
  );
});

test("a five 3 points better wins as often as the luck curve says (within 0.05 over 300 series)", () => {
  // Every player is 83 or 80, so the spread is 3 and counts as the minimum (5):
  // the curve says ~0.91, the unstretched sim would give ~0.79.
  const user = naturalFive(83);
  const cpu = naturalFive(80);
  const expected = luckWinProbability(3, 5);
  const rate = winRate(seeds("ss-odds", 300).map((s) => withSeed(s, () => simulateSeries(user, cpu))));
  assert.ok(Math.abs(rate - expected) < 0.05, `won ${rate}, curve says ${expected}`);
});

test("an adjustment comes off a side's team score: equal fives, the user 3 down, wins as the curve says", () => {
  const five = naturalFive(83);
  const expected = luckWinProbability(-3, 5);
  const rate = winRate(
    seeds("ss-adjust", 300).map((s) =>
      withSeed(s, () => simulateSeries(five, five, undefined, undefined, { adjust: { user: -3, cpu: 0 } })),
    ),
  );
  assert.ok(Math.abs(rate - expected) < 0.06, `won ${rate}, curve says ${expected}`);
});

test("the Gauntlet's smaller swings make a five 2 points better win clearly more often", () => {
  const user = naturalFive(82);
  const cpu = naturalFive(80);
  const s = seeds("ss-gauntlet", 300);
  const normal = winRate(s.map((x) => withSeed(x, () => simulateSeries(user, cpu))));
  const gauntlet = winRate(
    s.map((x) =>
      withSeed(x, () => simulateSeries(user, cpu, undefined, undefined, { noiseScale: GAUNTLET_NOISE_SCALE })),
    ),
  );
  assert.ok(gauntlet >= normal + 0.07, `gauntlet ${gauntlet} vs normal ${normal}`);
});

test("the same seed plays the same series", () => {
  const user = naturalFive(82);
  const cpu = naturalFive(80);
  assert.deepEqual(
    withSeed("ss-same", () => simulateSeries(user, cpu)),
    withSeed("ss-same", () => simulateSeries(user, cpu)),
  );
});

test("a 1v1 series played twice in one seeded run plays out the same both times", () => {
  const user = naturalFive(82);
  const cpu = naturalFive(80);
  const [a, b] = withSeed("ss-twice", () => [simulateSeries(user, cpu), simulateSeries(user, cpu)]);
  assert.deepEqual(a, b);
});

// ── Invalid input ────────────────────────────────────────────────────

test("two empty rosters still play a series to four wins", () => {
  const empty = [null, null, null, null, null];
  const r = withSeed("ss-empty", () => simulateSeries(empty, empty));
  assert.equal(Math.max(r.userWins, r.cpuWins), WINS_TO_TAKE_SERIES);
  assert.ok(r.games.every((g) => Number.isFinite(g.userScore) && Number.isFinite(g.cpuScore)));
});
