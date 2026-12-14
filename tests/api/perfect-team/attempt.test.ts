/**
 * Action: a signed-in player sends their five for a Perfect Team puzzle
 * (POST /api/perfect-team/attempt, { puzzleId, picks }). The server checks the
 * five are different players from that puzzle within the budget, scores them
 * against the puzzle's best team, and rates the player's first try at the
 * puzzle (their 'perfect-team' rating one way, the puzzle's the other); later
 * tries are scored only (src/server/perfectPuzzles.ts, record_puzzle_attempt).
 * Runs against the local Supabase stack: real sign-in, real database, the real
 * route.
 *
 * Shared state: a puzzle's rating is one row for everyone. Each test plays a
 * day's puzzle ("d~<date>") from a past date nobody has played on this
 * database, so the puzzle starts at its start rating and is the test's own.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePuzzleId,
  PUZZLE_K,
  puzzlePlayers,
  puzzleRatingChange,
  puzzleResult,
  puzzleStartRating,
  type PuzzleRef,
} from "@/domain/modes/perfectPuzzles";
import { bestTeam, costOf, PERFECT_BUDGET, perfectScore, type PricedPlayer } from "@/domain/modes/perfectTeam";
import { viablePools } from "@/domain/players/randomPool";
import { currentDay } from "@/domain/progression/missions";
import { kFor, RATING_START } from "@/domain/pvp/rating";
import { random, withSeed } from "@/domain/rng";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/perfect-team/attempt/route"));
});

const attempt = (body: unknown, player: TestPlayer | null) => POST(post("/api/perfect-team/attempt", body, player));
const ids = (picks: PricedPlayer[]) => picks.map((p) => p.player.id);

interface Puzzle {
  ref: PuzzleRef;
  priced: PricedPlayer[];
  best: ReturnType<typeof bestTeam>;
}

/**
 * The past dates the tests play, in a fixed (seeded) order: every run on a
 * fresh database plays the same puzzles. Each call takes the next date, so
 * tests running at once never share one; a date already played on this
 * database (an earlier local run) is skipped.
 */
const PAST_DATES = withSeed("api-perfect-team-attempt", () =>
  Array.from({ length: 2_000 }, () => {
    const day = Date.UTC(1900, 0, 1) + Math.floor(random("date") * 45_000) * 86_400_000;
    return new Date(day).toISOString().slice(0, 10);
  }),
);
let nextDate = 0;

/**
 * Starting state: a day's puzzle from the next past date (PAST_DATES) that has no rating
 * row yet (nobody has played it), and that `fits` the test's starting state
 * (a few dates' cheapest five draw, or their five dearest fit the budget).
 */
async function freshPuzzle(fits: (pz: Puzzle) => boolean = () => true): Promise<Puzzle> {
  for (let i = 0; i < 40; i++) {
    const ref = parsePuzzleId(`d~${PAST_DATES[nextDate++ % PAST_DATES.length]}`, viablePools(), currentDay())!;
    const { data, error } = await admin.from("puzzle_ratings").select("puzzle_id").eq("puzzle_id", ref.id);
    if (error) throw new Error(error.message);
    if (data.length > 0) continue;
    const priced = puzzlePlayers(ref);
    const pz = { ref, priced, best: bestTeam(priced, ref.category) };
    if (fits(pz)) return pz;
  }
  throw new Error("no unplayed puzzle date fits the starting state");
}

/** The cheapest five: within the budget, and usually well short of the best team. */
const cheapest = (pz: Puzzle) => [...pz.priced].sort((a, b) => a.price - b.price).slice(0, 5);
const dearest = (pz: Puzzle) => [...pz.priced].sort((a, b) => b.price - a.price).slice(0, 5);
/** The puzzle's cheapest five lose (they're more than the draw margin short of the best). */
const cheapestLoses = (pz: Puzzle) => puzzleResult(perfectScore(cheapest(pz), pz.ref.category), pz.best.score) === 0;
/** The puzzle's five dearest cost more than the budget. */
const dearestOverBudget = (pz: Puzzle) => costOf(dearest(pz)) > PERFECT_BUDGET;

/**
 * A puzzle with a five that draws (within the margin of the best, not equal):
 * the best five with one player swapped. Searches fresh puzzles until one has it.
 */
async function puzzleWithADraw(): Promise<{ pz: Puzzle; draw: PricedPlayer[] }> {
  for (let i = 0; i < 10; i++) {
    const pz = await freshPuzzle();
    for (let out = 0; out < 5; out++)
      for (const sub of pz.priced) {
        if (pz.best.picks.includes(sub)) continue;
        const five = pz.best.picks.map((p, j) => (j === out ? sub : p));
        if (costOf(five) > PERFECT_BUDGET) continue;
        if (puzzleResult(perfectScore(five, pz.ref.category), pz.best.score) === 0.5) return { pz, draw: five };
      }
  }
  throw new Error("no puzzle with a drawing five found");
}

/** Starting state: the player's stored puzzle rating, with these wins and losses. */
async function solverRated(userId: string, rating: number, wins: number, losses: number): Promise<void> {
  const { error } = await admin
    .from("ratings")
    .insert({ user_id: userId, format: "perfect-team", rating, wins, losses });
  if (error) throw new Error(error.message);
}

/** Ending state: the player's stored attempts, their puzzle rating, and the puzzle's rating row. */
async function stored(userId: string, puzzleId: string) {
  const [attempts, rating, puzzle] = await Promise.all([
    admin.from("puzzle_attempts").select("puzzle_id, picks, result, rating_before").eq("user_id", userId),
    admin.from("ratings").select("rating, wins, losses").eq("user_id", userId).eq("format", "perfect-team"),
    admin.from("puzzle_ratings").select("rating, plays, wins, losses").eq("puzzle_id", puzzleId),
  ]);
  for (const r of [attempts, rating, puzzle]) if (r.error) throw new Error(r.error.message);
  return { attempts: attempts.data!, rating: rating.data![0] ?? null, puzzle: puzzle.data![0] ?? null };
}

describe("perfect-team attempt", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a first try with the best five is scored on the server, rated a win against the puzzle's start rating, and stored", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const start = puzzleStartRating(pz.priced, pz.ref.category, pz.ref.id);
    const res = await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, me);
    assert.equal(res.status, 200);
    const out = (await res.json()) as Record<string, number | boolean>;
    assert.deepEqual(
      [out.rated, out.result, out.score, out.best, out.puzzleRating],
      [true, 1, pz.best.score, pz.best.score, start],
    );
    // A new solver's K, against the puzzle's start rating; the puzzle moves the other way with its own K.
    const change = puzzleRatingChange(RATING_START, start, 1, kFor(0));
    assert.ok(change > 0, `a win raises the rating (${change})`);
    assert.deepEqual([out.change, out.rating], [change, RATING_START + change]);
    const after = await stored(me.id, pz.ref.id);
    assert.deepEqual(after.attempts, [
      { puzzle_id: pz.ref.id, picks: ids(pz.best.picks), result: 1, rating_before: RATING_START },
    ]);
    assert.deepEqual(after.rating, { rating: RATING_START + change, wins: 1, losses: 0 });
    assert.deepEqual(after.puzzle, {
      rating: start - puzzleRatingChange(RATING_START, start, 1, PUZZLE_K),
      plays: 1,
      wins: 1,
      losses: 0,
    });
    assert.ok(after.puzzle.rating < start, `a solved puzzle's rating goes down (${start} → ${after.puzzle.rating})`);
  });

  test("a first try well short of the best is rated a loss: the player's rating falls and the puzzle's rises", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle(cheapestLoses)];
    const start = puzzleStartRating(pz.priced, pz.ref.category, pz.ref.id);
    const out = (await (await attempt({ puzzleId: pz.ref.id, picks: ids(cheapest(pz)) }, me)).json()) as Record<
      string,
      number | boolean
    >;
    assert.deepEqual([out.rated, out.result], [true, 0]);
    assert.ok((out.change as number) < 0, `a miss lowers the rating (${out.change})`);
    const after = await stored(me.id, pz.ref.id);
    assert.deepEqual(after.rating, { rating: RATING_START + (out.change as number), wins: 0, losses: 1 });
    assert.ok(after.puzzle.rating > start, `an unsolved puzzle's rating goes up (${start} → ${after.puzzle.rating})`);
  });

  test("a first try within the draw margin of the best is rated a draw: counted on the puzzle, not as a win or loss for the player", async () => {
    const me = await newSignedInPlayer();
    const { pz, draw } = await puzzleWithADraw();
    const start = puzzleStartRating(pz.priced, pz.ref.category, pz.ref.id);
    const out = (await (await attempt({ puzzleId: pz.ref.id, picks: ids(draw) }, me)).json()) as Record<
      string,
      number | boolean
    >;
    const change = puzzleRatingChange(RATING_START, start, 0.5, kFor(0));
    assert.deepEqual([out.rated, out.result, out.change], [true, 0.5, change]);
    const after = await stored(me.id, pz.ref.id);
    assert.deepEqual(after.rating, { rating: RATING_START + change, wins: 0, losses: 0 });
    assert.deepEqual(
      [after.attempts[0]?.result, after.puzzle?.plays, after.puzzle?.wins, after.puzzle?.losses],
      [0.5, 1, 0, 0],
    );
    const { data } = await admin.from("puzzle_ratings").select("draws").eq("puzzle_id", pz.ref.id).single();
    assert.equal(data?.draws, 1);
  });

  test("a rated player's first try at a puzzle someone has played is rated from the puzzle's stored rating, with the K for their games", async () => {
    const [first, me, pz] = [await newSignedInPlayer(), await newSignedInPlayer(), await freshPuzzle(cheapestLoses)];
    await attempt({ puzzleId: pz.ref.id, picks: ids(cheapest(pz)) }, first);
    const puzzleNow = (await stored(first.id, pz.ref.id)).puzzle!;
    await solverRated(me.id, 1300, 12, 9);
    const out = (await (await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, me)).json()) as Record<
      string,
      number | boolean
    >;
    const change = puzzleRatingChange(1300, puzzleNow.rating, 1, kFor(21));
    assert.deepEqual(
      [out.rated, out.puzzleRating, out.change, out.rating],
      [true, puzzleNow.rating, change, 1300 + change],
    );
    const after = await stored(me.id, pz.ref.id);
    assert.deepEqual(after.rating, { rating: 1300 + change, wins: 13, losses: 9 });
    assert.deepEqual(after.puzzle, {
      rating: puzzleNow.rating - puzzleRatingChange(1300, puzzleNow.rating, 1, PUZZLE_K),
      plays: 2,
      wins: 1,
      losses: 1,
    });
  });

  test("a draw counts as a game: after 19 wins and losses and a draw, the next try is rated with the K for 20 games", async () => {
    const me = await newSignedInPlayer();
    await solverRated(me.id, 1300, 10, 9);
    const { pz: drawn, draw } = await puzzleWithADraw();
    assert.equal((await attempt({ puzzleId: drawn.ref.id, picks: ids(draw) }, me)).status, 200);
    const ratingNow = (await stored(me.id, drawn.ref.id)).rating!.rating;
    const pz = await freshPuzzle();
    const start = puzzleStartRating(pz.priced, pz.ref.category, pz.ref.id);
    const out = (await (await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, me)).json()) as Record<
      string,
      number | boolean
    >;
    assert.notEqual(kFor(20), kFor(19), "20 games is past the provisional K");
    assert.deepEqual([out.rated, out.change], [true, puzzleRatingChange(ratingNow, start, 1, kFor(20))]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("two first tries at a puzzle sent at once: only one is rated, and the ratings move once", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const res = await Promise.all([
      attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, me),
      attempt({ puzzleId: pz.ref.id, picks: ids(cheapest(pz)) }, me),
    ]);
    assert.deepEqual(
      res.map((r) => r.status),
      [200, 200],
    );
    const outs = (await Promise.all(res.map((r) => r.json()))) as { rated: boolean; change: number; rating: number }[];
    assert.deepEqual(outs.map((o) => o.rated).sort(), [false, true]);
    const rated = outs.find((o) => o.rated)!;
    const after = await stored(me.id, pz.ref.id);
    assert.equal(after.attempts.length, 1);
    // The player's rating moved once, by the rated try's change. (Counted by rating, not
    // wins + losses: whichever try wins the race is rated, and the cheapest five can draw,
    // which the player's row doesn't record.)
    assert.equal(after.rating!.rating, RATING_START + rated.change);
    assert.equal(rated.rating, after.rating!.rating);
    assert.equal(after.puzzle!.plays, 1);
  });

  test("a second try at a puzzle is scored but not rated, and changes nothing stored", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    await attempt({ puzzleId: pz.ref.id, picks: ids(cheapest(pz)) }, me);
    const before = await stored(me.id, pz.ref.id);
    const res = await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, me);
    assert.equal(res.status, 200);
    const out = (await res.json()) as Record<string, number | boolean>;
    assert.deepEqual(
      [out.rated, out.result, out.score, out.change, out.rating],
      [false, 1, pz.best.score, 0, before.rating!.rating],
    );
    assert.deepEqual(await stored(me.id, pz.ref.id), before);
  });

  test("a signed-out visitor's five aren't scored (401) and the puzzle isn't touched", async () => {
    const pz = await freshPuzzle();
    assert.equal((await errorOf(await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, null))).status, 401);
    assert.equal((await stored("00000000-0000-0000-0000-000000000000", pz.ref.id)).puzzle, null);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a player from outside the puzzle, the same player twice, or a five over the budget is refused (400) and nothing is stored", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle(dearestOverBudget)];
    const five = ids(cheapest(pz));
    for (const picks of [
      ids(dearest(pz)),
      [five[0], five[0], five[1], five[2], five[3]],
      [...five.slice(0, 4), 999_999],
    ])
      assert.deepEqual(await errorOf(await attempt({ puzzleId: pz.ref.id, picks }, me)), {
        status: 400,
        error: "That team isn't five of this puzzle's players within the budget.",
      });
    assert.deepEqual(await stored(me.id, pz.ref.id), { attempts: [], rating: null, puzzle: null });
  });

  test("a puzzle id that isn't a puzzle is refused (400): a number past the pool's puzzles, a day still to come, made-up text", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const picks = ids(cheapest(pz));
    for (const puzzleId of ["all-stars~999", "all-stars~0", "d~2999-01-01", "no-such-pool~1", "nope"])
      assert.deepEqual(
        await errorOf(await attempt({ puzzleId, picks }, me)),
        { status: 400, error: "That isn't a puzzle." },
        puzzleId,
      );
    assert.deepEqual(await errorOf(await attempt({ puzzleId: `d~${"9".repeat(80)}`, picks }, me)), {
      status: 400,
      error: "Bad request.",
    });
    assert.deepEqual((await stored(me.id, pz.ref.id)).attempts, []);
  });

  test("a day's puzzle for a date that doesn't exist is refused (400) and nothing is stored", async () => {
    const me = await newSignedInPlayer();
    // A random past year, so a run where the bug is still there leaves rows nobody else reads.
    const year = String(1000 + Math.floor(Math.random() * 1000));
    for (const puzzleId of [`d~${year}-13-01`, `d~${year}-02-30`, `d~${year}-00-00`]) {
      const ref = parsePuzzleId(puzzleId, viablePools(), currentDay());
      const picks = ref ? ids([...puzzlePlayers(ref)].sort((a, b) => a.price - b.price).slice(0, 5)) : [1, 2, 3, 4, 5];
      assert.deepEqual(
        await errorOf(await attempt({ puzzleId, picks }, me)),
        { status: 400, error: "That isn't a puzzle." },
        puzzleId,
      );
    }
    assert.deepEqual((await stored(me.id, "")).attempts, []);
  });

  test("four picks, six, picks that aren't whole numbers, no puzzle id, or a body that isn't JSON are a 400", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const five = ids(cheapest(pz));
    for (const body of [
      { puzzleId: pz.ref.id, picks: five.slice(0, 4) },
      { puzzleId: pz.ref.id, picks: [...five, ids(pz.best.picks).find((id) => !five.includes(id)) ?? 1] },
      { puzzleId: pz.ref.id, picks: ["a", "b", "c", "d", "e"] },
      { puzzleId: pz.ref.id, picks: five.map((id) => id + 0.5) },
      { puzzleId: pz.ref.id, picks: "1,2,3,4,5" },
      { picks: five },
      { puzzleId: 7, picks: five },
      "not json",
    ])
      assert.deepEqual(
        await errorOf(await attempt(body, me)),
        { status: 400, error: "Bad request." },
        JSON.stringify(body),
      );
    assert.deepEqual(await stored(me.id, pz.ref.id), { attempts: [], rating: null, puzzle: null });
  });
});
