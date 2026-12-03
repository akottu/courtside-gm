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
  PUZZLE_SOLVERS,
  puzzlePlayers,
  puzzleRatingChange,
  puzzleResult,
  puzzleStartRating,
  PUZZLES_PER_POOL,
} from "@/domain/modes/perfectPuzzles";
import { bestTeam, pricePool } from "@/domain/modes/perfectTeam";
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

test("Puzzles: a puzzle every strategy solves starts at the bottom; one every strategy loses starts at the top", () => {
  const easy = [] as number[];
  const hard = [] as number[];
  for (const cat of POOLS.slice(0, 60))
    for (let n = 1; n <= 3; n++) {
      const ref = parsePuzzleId(poolPuzzleId(cat, n), POOLS, TODAY)!;
      const priced = puzzlePlayers(ref);
      const best = bestTeam(priced, ref.category).score;
      const results = PUZZLE_SOLVERS.map((s) =>
        puzzleResult(bestTeam(s.solve(priced, ref.category), ref.category).score, best),
      );
      if (results.every((r) => r === 1)) easy.push(puzzleStartRating(priced, ref.category));
      if (results.every((r) => r === 0)) hard.push(puzzleStartRating(priced, ref.category));
    }
  assert.ok(easy.length > 0 && hard.length > 0, "the sample has both kinds");
  for (const r of easy) assert.equal(r, PUZZLE_RATING_MIN);
  for (const r of hard) assert.equal(r, PUZZLE_RATING_MAX);
});

test("Puzzles: the more strategies a puzzle beats, the higher it starts (never lower)", () => {
  const byPoints = new Map<number, number[]>();
  for (const cat of POOLS.slice(0, 60))
    for (let n = 1; n <= 3; n++) {
      const ref = parsePuzzleId(poolPuzzleId(cat, n), POOLS, TODAY)!;
      const priced = puzzlePlayers(ref);
      const best = bestTeam(priced, ref.category).score;
      const points = PUZZLE_SOLVERS.map((s) =>
        puzzleResult(bestTeam(s.solve(priced, ref.category), ref.category).score, best),
      ).reduce<number>((a, b) => a + b, 0);
      byPoints.set(points, [...(byPoints.get(points) ?? []), puzzleStartRating(priced, ref.category)]);
    }
  const avg = Array.from(byPoints.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, rs]) => rs.reduce((a, b) => a + b, 0) / rs.length);
  for (let i = 1; i < avg.length; i++)
    assert.ok(avg[i] <= avg[i - 1], "more points for the strategies, never a harder puzzle");
  assert.ok(avg[avg.length - 1] < avg[0], "and the ends differ");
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
