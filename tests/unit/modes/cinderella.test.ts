// Cinderella's bracket (src/domain/modes/cinderella.ts): 64 teams in four
// regions, you the 16 seed of one; seeds set CPU levels and facilities, yours
// grows with each win; one game a round; your
// opponent each round is whoever came out of your part of the bracket; AI
// games are drawn from the run's seed; once you're out the rest plays to a
// champion.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aiGameOdds,
  CINDERELLA_GMS,
  cinderellaBracket,
  cinderellaField,
  cinderellaRound,
  seedFacility,
  seedLevel,
  teamLabel,
  upgradedAfter,
  yourFacility,
  yourPath,
} from "@/domain/modes/cinderella";

const WIN = { userWins: 1, cpuWins: 0 };
const LOSS = { userWins: 0, cpuWins: 1 };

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

test("seeds set the CPU level: the 1 seed a Legend, the 8 an All-Star, the 16 a Rookie", () => {
  assert.equal(seedLevel(1), "legend");
  assert.equal(seedLevel(8), "all-star");
  assert.equal(seedLevel(16), "rookie");
});

test("seeds set facilities, the higher the better: the 1 seed's is the best, the low seeds a Practice Gym", () => {
  assert.equal(seedFacility(1).name, "Elite Campus");
  assert.ok(seedFacility(1).bonus > seedFacility(4).bonus);
  assert.ok(seedFacility(4).bonus > seedFacility(8).bonus);
  assert.equal(seedFacility(12).name, "Practice Gym");
});

test("your facility starts at Training Staff and upgrades each weekend: Sports Science Center, then Elite Campus", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((w) => yourFacility(w).name),
    [
      "Training Staff",
      "Training Staff",
      "Sports Science Center",
      "Sports Science Center",
      "Elite Campus",
      "Elite Campus",
      "Elite Campus",
    ],
  );
  assert.equal(
    cinderellaField("gym")
      .teams.flat()
      .find((t) => t.you)?.facility.name,
    "Training Staff",
  );
});

test("only the wins that end a weekend (2nd and 4th) buy an upgrade", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((w) => upgradedAfter(w)),
    [false, false, true, false, true, false, false],
  );
});

test("one AI game: a 1 seed is a heavy favourite over a 16, an 8 a modest one over a 9", () => {
  assert.ok(aiGameOdds(stub(1), stub(16)) > 0.9);
  const eightNine = aiGameOdds(stub(8), stub(9));
  assert.ok(eightNine > 0.5 && eightNine < 0.75, String(eightNine));
  assert.ok(Math.abs(aiGameOdds(stub(1), stub(1)) - 0.5) < 1e-9);
});

test("every AI game in the bracket has a final score in points, the winner's first and higher", () => {
  const b = cinderellaBracket("singles", [WIN, LOSS]);
  for (const g of b.rounds.flat().filter((g) => !g.a.you && !g.b.you)) {
    const [w, l] = g.score!;
    assert.ok(w > l && l >= 90 && w <= 140, `${w}-${l}`);
  }
});

test("your games show your points when the run kept them, the winner's first, win or lose", () => {
  const b = cinderellaBracket("points", [
    { ...WIN, userScore: 108, cpuScore: 101 },
    { ...LOSS, userScore: 97, cpuScore: 112 },
  ]);
  assert.deepEqual(
    yourPath(b).map((g) => g.score),
    [
      [108, 101],
      [112, 97],
    ],
  );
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

test("a negative or broken win count is the starting Training Staff, and buys no upgrade", () => {
  assert.equal(yourFacility(-3).name, "Training Staff");
  assert.equal(yourFacility(Number.NaN).name, "Training Staff");
  assert.equal(upgradedAfter(-2), false);
  assert.equal(upgradedAfter(Number.NaN), false);
});

test("a round outside 1-6 is clamped to the first or last", () => {
  assert.equal(cinderellaRound(0).name, "Round of 64");
  assert.equal(cinderellaRound(99).name, "Championship");
  assert.equal(cinderellaRound(Number.NaN).name, "Round of 64");
});

test("a run saved before points were kept shows your games as games won, 1-0", () => {
  const b = cinderellaBracket("old-run", [WIN, LOSS]);
  assert.deepEqual(
    yourPath(b).map((g) => g.score),
    [
      [1, 0],
      [1, 0],
    ],
  );
});

test("results past the end of the tournament are ignored", () => {
  const b = cinderellaBracket("extra", [WIN, WIN, WIN, WIN, WIN, WIN, WIN, LOSS]);
  assert.equal(b.champion?.you, true);
  assert.equal(b.rounds.length, 6);
});

function stub(seed: number) {
  return { name: `S${seed}`, seed, region: 0, level: seedLevel(seed), facility: seedFacility(seed), you: false };
}
