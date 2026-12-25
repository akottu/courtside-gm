/**
 * Action: a signed-in player asks for their next rated Perfect Team puzzle
 * (POST /api/perfect-team/next, no body). The server draws a random handful of
 * pool puzzles, drops the ones the player has already attempted, stores a
 * start rating for any never offered before, and returns the one rated nearest
 * the player's puzzle rating (aimed up to ±150 either way), as { id, rating }
 * (src/server/perfectPuzzles.ts nextPuzzle). Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 *
 * Which puzzles are in the handful is the server's own Math.random (not game
 * randomness). To know the handful, a test replaces Math.random for the one
 * call with a cycle that draws exactly two puzzles, A and B, over and over;
 * each draw takes two numbers (pool, then puzzle number), so every draw is A
 * or B. The tests here run one at a time because of that.
 *
 * Shared state: puzzle rating rows are one per puzzle for everyone. Each test
 * picks pool puzzles (of 32,000) that have no row yet, so those are its own.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePuzzleId,
  poolPuzzleId,
  puzzlePlayers,
  puzzleStartRating,
  offeredPuzzleNumber,
  POOL_PUZZLE_FIRST,
  PUZZLES_PER_POOL,
  type PuzzleRef,
} from "@/domain/modes/perfectPuzzles";
import { viablePools } from "@/domain/players/randomPool";
import { currentDay } from "@/domain/progression/missions";
import { random, withSeed } from "@/domain/rng";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/perfect-team/next/route"));
});

const POOLS = viablePools();
const next = (player: TestPlayer | null, body: unknown = {}) => POST(post("/api/perfect-team/next", body, player));

interface Fresh {
  ref: PuzzleRef;
  pool: number;
  n: number;
  start: number;
}

async function hasRow(id: string): Promise<boolean> {
  const { data, error } = await admin.from("puzzle_ratings").select("puzzle_id").eq("puzzle_id", id);
  if (error) throw new Error(error.message);
  return data.length > 0;
}

/**
 * The pool puzzles the tests use, in a fixed (seeded) order: every run on a
 * fresh database uses the same ones. Each call takes the next, so tests
 * running at once never share one; one already offered on this database (an
 * earlier local run) is skipped.
 */
const POOL_PUZZLES = withSeed("api-perfect-team-next", () =>
  Array.from({ length: 2_000 }, () => ({
    pool: Math.floor(random("pool") * POOLS.length),
    n: offeredPuzzleNumber(random("n")),
  })),
);
let nextPuzzle = 0;

/** The next pool puzzle nobody has been offered on this database yet, and the start rating it will get. */
async function freshPoolPuzzle(): Promise<Fresh> {
  for (let i = 0; i < 20; i++) {
    const { pool, n } = POOL_PUZZLES[nextPuzzle++ % POOL_PUZZLES.length];
    const ref = parsePuzzleId(poolPuzzleId(POOLS[pool], n), POOLS, currentDay())!;
    if (await hasRow(ref.id)) continue;
    return { ref, pool, n, start: puzzleStartRating(puzzlePlayers(ref), ref.category, ref.id) };
  }
  throw new Error("no unoffered pool puzzle found");
}

/**
 * Starting state: two unoffered pool puzzles whose start ratings are more than
 * 300 apart, so whichever way the server aims (±150), the player rated at A's
 * rating is nearest A.
 */
async function farApartPair(): Promise<[Fresh, Fresh]> {
  const a = await freshPoolPuzzle();
  for (let i = 0; i < 30; i++) {
    const b = await freshPoolPuzzle();
    if (b.ref.id !== a.ref.id && Math.abs(b.start - a.start) > 300) return [a, b];
  }
  throw new Error("no second puzzle rated far from the first");
}

/** Runs `fn` with the server's draws limited to A and B (see the header). */
async function onlyDrawing<T>(a: Fresh, b: Fresh, fn: () => Promise<T>): Promise<T> {
  const mid = (i: number, count: number) => (i + 0.5) / count;
  const cycle = [
    mid(a.pool, POOLS.length),
    mid(a.n - POOL_PUZZLE_FIRST, PUZZLES_PER_POOL),
    mid(b.pool, POOLS.length),
    mid(b.n - POOL_PUZZLE_FIRST, PUZZLES_PER_POOL),
  ];
  const real = Math.random;
  let calls = 0;
  Math.random = () => cycle[calls++ % cycle.length];
  try {
    return await fn();
  } finally {
    Math.random = real;
  }
}

/** Starting state: the player's stored puzzle rating. */
async function rated(userId: string, rating: number): Promise<void> {
  const { error } = await admin
    .from("ratings")
    .insert({ user_id: userId, format: "perfect-team", rating, wins: 3, losses: 2 });
  if (error) throw new Error(error.message);
}

/** Starting state: the player has already attempted this puzzle. */
async function attempted(userId: string, puzzleId: string): Promise<void> {
  const { error } = await admin.from("puzzle_attempts").insert({
    user_id: userId,
    puzzle_id: puzzleId,
    picks: [1, 2, 3, 4, 5],
    score: 70,
    result: 0,
    rating_before: 1000,
    rating_change: -10,
    puzzle_rating_before: 1000,
  });
  if (error) throw new Error(error.message);
}

/** Ending state: these puzzles' rating rows (rating, plays), by id. */
async function rows(ids: string[]): Promise<Record<string, { rating: number; plays: number }>> {
  const { data, error } = await admin.from("puzzle_ratings").select("puzzle_id, rating, plays").in("puzzle_id", ids);
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.map((r) => [r.puzzle_id, { rating: r.rating, plays: r.plays }]));
}

describe("perfect-team next", () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a signed-in player is offered a pool puzzle (not a day's) with the rating stored for it", async () => {
    const me = await newSignedInPlayer();
    const res = await next(me);
    assert.equal(res.status, 200);
    const out = (await res.json()) as { id: string; rating: number };
    const ref = parsePuzzleId(out.id, POOLS, currentDay());
    assert.ok(ref && !ref.daily, `a pool puzzle id: ${out.id}`);
    assert.equal((await rows([out.id]))[out.id]?.rating, out.rating);
  });

  test("of the puzzles drawn, the one rated nearest the player is offered, and each never offered before gets its start rating stored", async () => {
    const [a, b] = await farApartPair();
    const me = await newSignedInPlayer();
    await rated(me.id, a.start);
    const res = await onlyDrawing(a, b, () => next(me));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: a.ref.id, rating: a.start });
    assert.deepEqual(await rows([a.ref.id, b.ref.id]), {
      [a.ref.id]: { rating: a.start, plays: 0 },
      [b.ref.id]: { rating: b.start, plays: 0 },
    });
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a puzzle the player has already attempted isn't offered, even when it's the one rated nearest them", async () => {
    const [a, b] = await farApartPair();
    const me = await newSignedInPlayer();
    await rated(me.id, a.start);
    await attempted(me.id, a.ref.id);
    const res = await onlyDrawing(a, b, () => next(me));
    assert.deepEqual(await res.json(), { id: b.ref.id, rating: b.start });
  });

  test("a signed-out visitor is refused (401) and no puzzle rating is stored", async () => {
    const [a, b] = await farApartPair();
    const res = await onlyDrawing(a, b, () => next(null));
    assert.equal((await errorOf(res)).status, 401);
    assert.deepEqual(await rows([a.ref.id, b.ref.id]), {});
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a body naming another player is ignored: the puzzle is picked for the caller, skipping what the caller has done", async () => {
    const [a, b] = await farApartPair();
    const [me, other] = [await newSignedInPlayer(), await newSignedInPlayer()];
    await rated(me.id, a.start);
    await attempted(me.id, a.ref.id);
    const res = await onlyDrawing(a, b, () => next(me, { userId: other.id, rating: a.start }));
    assert.deepEqual(await res.json(), { id: b.ref.id, rating: b.start });
  });
});
