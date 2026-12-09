// Cinderella's bracket (src/domain/modes/cinderella.ts): 64 teams in four
// regions, you the 16 seed of one; seeds set CPU levels and facilities; your
// opponent each round is whoever came out of your part of the bracket; AI
// series are drawn from the run's seed; once you're out the rest plays to a
// champion.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aiSeriesOdds,
  CINDERELLA_GMS,
  cinderellaBracket,
  cinderellaField,
  cinderellaRound,
  seedFacility,
  seedLevel,
  teamLabel,
  YOUR_FACILITY,
  yourPath,
} from "@/domain/modes/cinderella";

const WIN = { userWins: 4, cpuWins: 2 };
const LOSS = { userWins: 1, cpuWins: 4 };

// ── Happy ───────────────────────────────────────────────────────────

test("the field is 64 teams: you the 16 seed of one region, the 63 GMs each once, seeds 1-16 in every region", () => {
  const { teams, region } = cinderellaField("field");
  assert.equal(teams.flat().length, 64);
  const you = teams.flat().filter((t) => t.you);
  assert.deepEqual(
    you.map((t) => [t.seed, t.region]),
    [[16, region]],
  );
  const names = teams
    .flat()
    .filter((t) => !t.you)
    .map((t) => t.name);
  assert.deepEqual([...names].sort(), [...CINDERELLA_GMS].sort());
  for (const r of teams)
    assert.deepEqual(
      r.map((t) => t.seed).sort((a, b) => a - b),
      [...Array(16)].map((_, i) => i + 1),
    );
});

test("seeds set the CPU level and facilities: the 1 seed a Legend with the best, you a Practice Gym", () => {
  assert.equal(seedLevel(1), "legend");
  assert.equal(seedLevel(8), "all-star");
  assert.equal(seedLevel(16), "rookie");
  assert.ok(seedFacility(1).bonus > seedFacility(4).bonus);
  assert.ok(seedFacility(4).bonus > seedFacility(8).bonus);
  assert.equal(seedFacility(12).name, YOUR_FACILITY.name);
  assert.ok(aiSeriesOdds({ ...stub(1) }, { ...stub(16) }) > 0.9);
});

test("a new run's first game is you against your region's 1 seed, not played yet", () => {
  const b = cinderellaBracket("first", []);
  assert.equal(b.yourRound, 1);
  assert.equal(b.opponent?.seed, 1);
  assert.equal(b.opponent?.level, "legend");
  assert.equal(yourPath(b).length, 1);
  assert.equal(b.champion, null);
});

test("win round 1 and you meet the winner of your region's 8 vs 9", () => {
  const b = cinderellaBracket("second", [WIN]);
  assert.equal(b.yourRound, 2);
  assert.ok([8, 9].includes(b.opponent!.seed), String(b.opponent?.seed));
  const r32 = yourPath(b)[1];
  const feeder = b.rounds[0].find((g) => g.winner?.name === b.opponent!.name && !g.winner.you)!;
  assert.deepEqual(
    [feeder.a.seed, feeder.b.seed].sort((x, y) => x - y),
    [8, 9],
  );
  assert.equal(r32.winner, null);
});

test("win all six and you're the champion", () => {
  const b = cinderellaBracket("title", [WIN, WIN, WIN, WIN, WIN, WIN]);
  assert.equal(b.yourRound, null);
  assert.equal(b.champion?.you, true);
  assert.equal(b.rounds.map((r) => r.length).join(","), "32,16,8,4,2,1");
});

// ── Sad ─────────────────────────────────────────────────────────────

test("lose and the bracket plays on without you to a champion, the team that beat you through to the next round", () => {
  const b = cinderellaBracket("out", [WIN, LOSS]);
  assert.equal(b.yourRound, null);
  assert.ok(b.champion && !b.champion.you);
  const lostTo = yourPath(b)[1].winner!;
  assert.ok(b.rounds[2].some((g) => g.a.name === lostTo.name || g.b.name === lostTo.name));
  assert.equal(b.rounds.length, 6);
});

test("the same run always has the same bracket; your result doesn't change the other regions", () => {
  const a = cinderellaBracket("same", [WIN, LOSS]);
  const b = cinderellaBracket("same", [WIN, LOSS]);
  assert.deepEqual(a, b);
  const other = (x: typeof a) => x.rounds[0].filter((g) => g.a.region !== x.region).map((g) => g.winner?.name);
  assert.deepEqual(other(a), other(cinderellaBracket("same", [LOSS])));
});

test("the six rounds by name, and a team as '(seed) name'", () => {
  assert.equal(cinderellaRound(1).name, "Round of 64");
  assert.equal(cinderellaRound(6).name, "Championship");
  assert.equal(teamLabel(stub(8)), "(8) S8");
});

// ── Invalid ─────────────────────────────────────────────────────────

test("a round outside 1-6 is clamped to the first or last", () => {
  assert.equal(cinderellaRound(0).name, "Round of 64");
  assert.equal(cinderellaRound(99).name, "Championship");
  assert.equal(cinderellaRound(Number.NaN).name, "Round of 64");
});

test("results past the end of the tournament are ignored", () => {
  const b = cinderellaBracket("extra", [WIN, WIN, WIN, WIN, WIN, WIN, WIN, LOSS]);
  assert.equal(b.champion?.you, true);
  assert.equal(b.rounds.length, 6);
});

function stub(seed: number) {
  return { name: `S${seed}`, seed, region: 0, level: seedLevel(seed), facility: seedFacility(seed), you: false };
}
