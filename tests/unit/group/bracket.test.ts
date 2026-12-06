// Seeding the finished group teams and playing the playoff bracket
// (playBracket), and the finishing order used for ratings (bracketPlaces);
// src/domain/pvp/groupDraft.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bracketPlaces, playBracket, resolveGroupDraft, type GroupResults } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { GROUP_STYLES, groupListFor, newGroup } from "../../helpers/pvp";

/** A finished sealed group of `n` GMs, ready for its bracket. */
function finished(seed: string, n: number, category = "all-decades") {
  const start = newGroup(seed, category, n);
  const lists = start.seats.map((_, seat) => groupListFor(start, seat, GROUP_STYLES.mixed(seat)));
  return withSeed(seed, () => resolveGroupDraft(start, lists));
}
/**
 * The played bracket for a seed. Brackets are slow to simulate and read-only
 * here, so each seed is played once and shared by the tests that read it.
 */
const played = new Map<string, GroupResults>();
function bracket(seed: string, n: number): GroupResults {
  const key = `${seed}/${n}`;
  if (!played.has(key)) {
    const end = finished(seed, n);
    played.set(
      key,
      withSeed(seed, () => playBracket(end)),
    );
  }
  return played.get(key)!;
}
const SEEDS_PER_SIZE = 2;

test("a bracket of 2-8 GMs plays one series fewer than there are GMs and crowns exactly one champion", () => {
  for (let n = 2; n <= 8; n++) {
    for (let k = 0; k < SEEDS_PER_SIZE; k++) {
      const results = bracket(`ko-${k}`, n);

      const played = results.rounds.flat().filter((s) => s.b !== null);
      assert.equal(played.length, n - 1, `${n} GMs`);
      assert.ok(played.every((s) => s.series && (s.series.userWins === 4 || s.series.cpuWins === 4)));
      assert.equal(results.place.filter((p) => p === 1).length, 1);
      assert.equal(results.place[results.champion], 1);
      assert.ok(results.place.every((p) => p >= 1));
    }
  }
});

test("seeds follow team rating; the top seeds get the byes; the higher seed is always side a (home court)", () => {
  for (const [n, byes] of [
    [3, 1],
    [4, 0],
    [5, 3],
    [6, 2],
    [7, 1],
    [8, 0],
  ] as const) {
    const results = bracket("ko-0", n);

    const r = results.seeds.map((s) => results.teamRatings[s]);
    assert.deepEqual(
      r,
      [...r].sort((x, y) => y - x),
      `${n} GMs: seeded by rating`,
    );
    const first = results.rounds[0];
    const byeSeats = first.filter((s) => s.b === null).map((s) => s.a);
    assert.equal(byeSeats.length, byes, `${n} GMs -> ${byes} byes`);
    assert.deepEqual(
      byeSeats.map((s) => results.seeds.indexOf(s)).sort(),
      Array.from({ length: byes }, (_, i) => i),
    );
    for (const s of results.rounds.flat())
      if (s.b !== null) assert.ok(results.seeds.indexOf(s.a) < results.seeds.indexOf(s.b), `${n} GMs: a is higher`);
  }
});

test("the finishing order places every GM 1 to n, never above someone who went further in the bracket", () => {
  for (let n = 2; n <= 8; n++) {
    for (let k = 0; k < SEEDS_PER_SIZE; k++) {
      const results = bracket(`ko-${k}`, n);

      const { place } = bracketPlaces(results);

      assert.equal(place[results.champion], 1);
      assert.equal(place.filter((p) => p === 1).length, 1);
      assert.ok(place.every((p) => p >= 1 && p <= n));
      for (let s = 0; s < n; s++)
        for (let t = 0; t < n; t++)
          if (results.place[s] < results.place[t]) assert.ok(place[s] < place[t], `${n} GMs: seat ${s} above ${t}`);
    }
  }
});

/** The first-round pairings as seed numbers (1 = top seed), bye slots left out. */
const firstRoundSeeds = (r: GroupResults) =>
  r.rounds[0].filter((s) => s.b !== null).map((s) => [r.seeds.indexOf(s.a) + 1, r.seeds.indexOf(s.b!) + 1]);

test("four GMs open 1 v 4 and 2 v 3", () => {
  assert.deepEqual(firstRoundSeeds(bracket("ko-0", 4)), [
    [1, 4],
    [2, 3],
  ]);
});

test("eight GMs open 1 v 8, 4 v 5, 2 v 7 and 3 v 6, so the top two seeds can only meet in the final", () => {
  const r = bracket("ko-0", 8);

  assert.deepEqual(firstRoundSeeds(r), [
    [1, 8],
    [4, 5],
    [2, 7],
    [3, 6],
  ]);
  const [top, second] = r.seeds;
  const final = r.rounds.at(-1)!;
  for (const round of r.rounds.slice(0, -1))
    for (const s of round) assert.ok(!(new Set([s.a, s.b]).has(top) && new Set([s.a, s.b]).has(second)), "met early");
  assert.equal(final.length, 1);
});

test("in an eight-GM bracket the runner-up places 2nd, semifinal losers 3rd and quarterfinal losers 5th", () => {
  const results = bracket("ko-0", 8);

  const sorted = [...results.place].sort((a, b) => a - b);

  assert.deepEqual(sorted, [1, 2, 3, 3, 5, 5, 5, 5]);
});

test("GMs who went out in the same round are ordered by point differential in the series they lost", () => {
  const results = bracket("ko-1", 8);

  const { place, pointDiff } = bracketPlaces(results);

  const quarterLosers = results.rounds[0].map((s) => (s.winner === s.a ? s.b! : s.a));
  const byDiff = [...quarterLosers].sort((x, y) => pointDiff[y] - pointDiff[x]);
  const places = byDiff.map((s) => place[s]);
  assert.deepEqual(
    places,
    [...places].sort((x, y) => x - y),
  );
  assert.ok(places[0] >= 5, "quarterfinal losers finish 5th or lower");
});

test("the same finished teams under the same seed play the same bracket", () => {
  const end = finished("bracket-replay", 6);

  const a = withSeed("bracket-replay", () => playBracket(end));
  const b = withSeed("bracket-replay", () => playBracket(end));

  assert.deepEqual(a, b);
});

test("sixteen GMs play a 16-team bracket: four rounds, round-of-16 losers 9th", () => {
  const r = bracket("sixteen", 16);
  assert.equal(r.rounds.length, 4);
  assert.equal(r.rounds[0].length, 8);
  assert.equal(r.place[r.champion], 1);
  assert.equal(r.place.filter((p) => p === 9).length, 8);
  assert.equal(r.place.filter((p) => p === 5).length, 4);
});
