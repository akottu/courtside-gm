import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dailyPuzzleId,
  nearestPuzzle,
  parsePuzzleId,
  poolPuzzleId,
  PUZZLE_DRAW_MARGIN,
  PUZZLE_RATING_MAX,
  PUZZLE_RATING_MIN,
  cpuPuzzlePicks,
  cpuPuzzleResults,
  PUZZLE_CPU_TRIES,
  puzzlePlayers,
  puzzleRatingChange,
  puzzleResult,
  puzzleStartRating,
  PUZZLES_PER_POOL,
} from "@/domain/modes/perfectPuzzles";
import { bestTeam, perfectScore, pricePool } from "@/domain/modes/perfectTeam";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { CPU_START_RATINGS } from "@/domain/pvp/rating";
import { drawPool } from "@/domain/players/pools";
import { viablePools } from "@/domain/players/randomPool";
import { withSeed } from "@/domain/rng";

const POOLS = viablePools();
const TODAY = "2026-12-03";

test("Puzzles: a pool puzzle is that pool's nth draw, the same draw the old ?category=&n= link gave", () => {
  const ref = parsePuzzleId(poolPuzzleId("all-stars", 7), POOLS, TODAY)!;
  assert.equal(ref.category, "all-stars");
  assert.equal(ref.daily, false);
  const old = withSeed("perfect-team-all-stars-7", () => pricePool(drawPool("all-stars")));
  assert.deepEqual(
    puzzlePlayers(ref).map((p) => [p.player.id, p.price]),
    old.map((p) => [p.player.id, p.price]),
  );
});

test("Puzzles: a day's puzzle is the one Perfect Team already served that day", () => {
  const ref = parsePuzzleId(dailyPuzzleId(TODAY), POOLS, TODAY)!;
  assert.equal(ref.daily, true);
  assert.equal(ref.seed, `perfect-team-${TODAY}`);
  assert.ok(POOLS.includes(ref.category));
});

test("Puzzles: ids that aren't puzzles are refused, and so are days still to come", () => {
  for (const id of [
    "all-stars",
    "all-stars~0",
    `all-stars~${PUZZLES_PER_POOL + 1}`,
    "all-stars~1.5",
    "all-stars~01",
    "no-such-pool~1",
    "all-stars~1~2",
    "d~2026-12-04",
    "d~yesterday",
  ])
    assert.equal(parsePuzzleId(id, POOLS, TODAY), null, id);
});

test("Puzzles: the top score wins, within the draw margin draws, further off loses", () => {
  assert.equal(puzzleResult(90.8, 90.8), 1);
  assert.equal(puzzleResult(90.8 - 0.1, 90.8), 0.5);
  assert.equal(puzzleResult(90.8 - PUZZLE_DRAW_MARGIN, 90.8), 0.5);
  assert.equal(puzzleResult(90.8 - PUZZLE_DRAW_MARGIN - 0.1, 90.8), 0);
});

test("Puzzles: beating a harder puzzle gains more; losing to an easier one costs more; a draw between equals moves nothing", () => {
  assert.ok(puzzleRatingChange(1000, 1400, 1, 32) > puzzleRatingChange(1000, 600, 1, 32));
  assert.ok(puzzleRatingChange(1000, 600, 0, 32) < puzzleRatingChange(1000, 1400, 0, 32));
  assert.equal(puzzleRatingChange(1000, 1000, 0.5, 32), 0);
  assert.equal(puzzleRatingChange(1000, 1000, 1, 32), 16);
});

const SAMPLE = POOLS.slice(0, 50).map((cat, i) => parsePuzzleId(poolPuzzleId(cat, (i % 7) + 1), POOLS, TODAY)!);

test("Puzzles: Legend reads every player right, so always builds a perfect team", () => {
  for (const ref of SAMPLE.slice(0, 15)) {
    const priced = puzzlePlayers(ref);
    const best = bestTeam(priced, ref.category).score;
    const picks = cpuPuzzlePicks(priced, ref.category, "legend", "t");
    assert.equal(puzzleResult(perfectScore(picks, ref.category), best), 1, ref.id);
  }
});

test("Puzzles: a weaker CPU level solves fewer puzzles than a stronger one", () => {
  const points = (tier: (typeof CPU_TIER_IDS)[number]) =>
    SAMPLE.reduce((sum, ref) => {
      const priced = puzzlePlayers(ref);
      const best = bestTeam(priced, ref.category).score;
      return sum + puzzleResult(perfectScore(cpuPuzzlePicks(priced, ref.category, tier, "t"), ref.category), best);
    }, 0);
  const rookie = points("rookie");
  const starter = points("starter");
  const legend = points("legend");
  assert.ok(rookie < starter && starter < legend, `${rookie} < ${starter} < ${legend}`);
});

test("Puzzles: the better the CPU levels do on a puzzle, the lower it starts (never higher)", () => {
  const rows = SAMPLE.map((ref) => {
    const priced = puzzlePlayers(ref);
    const total = cpuPuzzleResults(priced, ref.category, ref.id).reduce<number>((s, r) => s + r.result, 0);
    return { total, rating: puzzleStartRating(priced, ref.category, ref.id) };
  }).sort((x, y) => x.total - y.total);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].rating <= rows[i - 1].rating, "more solved, never harder");
  assert.ok(rows[rows.length - 1].rating < rows[0].rating, "and the ends differ");
  for (const r of rows) assert.ok(r.rating >= PUZZLE_RATING_MIN && r.rating <= PUZZLE_RATING_MAX);
});

test("Puzzles: every CPU level gets the same number of tries, each at its own rating", () => {
  const ref = SAMPLE[0];
  const results = cpuPuzzleResults(puzzlePlayers(ref), ref.category, ref.id);
  for (const tier of CPU_TIER_IDS) {
    const mine = results.filter((r) => r.tier === tier);
    assert.equal(mine.length, PUZZLE_CPU_TRIES);
    assert.ok(mine.every((r) => r.rating === CPU_START_RATINGS[tier]));
  }
});

test("Puzzles: the next puzzle is the one rated nearest the player", () => {
  const c = [
    { id: "a", rating: 400 },
    { id: "b", rating: 1100 },
    { id: "c", rating: 1600 },
  ];
  assert.equal(nearestPuzzle(c, 1000)?.id, "b");
  assert.equal(nearestPuzzle(c, 2000)?.id, "c");
  assert.equal(nearestPuzzle([], 1000), null);
});
