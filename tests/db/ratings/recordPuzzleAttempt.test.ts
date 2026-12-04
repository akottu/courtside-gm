/**
 * record_puzzle_attempt(user, puzzle, picks, score, result, rating_before,
 * change, puzzle_start, puzzle_before, puzzle_change) (db/schema/03-ratings.sql):
 * records a player's first attempt at a Perfect Team puzzle and moves their
 * 'perfect-team' rating and the puzzle's together (src/server/perfectPuzzles.ts
 * attemptPuzzle). Returns false, changing nothing, if the player already has an
 * attempt at that puzzle. Server only: a browser that could call it would set
 * its own rating.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, executeGrants } from "../../helpers/dbTrust/gamesRatingsFranchise";
import { attemptsOf, ownPuzzle, puzzleRow, ratedPuzzle, solverRow, storedAttempt } from "../../helpers/dbTrust/puzzles";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/recordPuzzleAttempt", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const SIGNATURE =
    "public.record_puzzle_attempt(uuid, text, integer[], real, real, integer, integer, integer, integer, integer)";
  const CALL = "select public.record_puzzle_attempt($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as rated";

  interface Args {
    user: string;
    puzzle: string;
    picks?: number[] | null;
    result?: number;
    change?: number;
    /** The puzzle's rating if it has no row yet. */
    start?: number;
    puzzleChange?: number;
  }
  const args = (a: Args) => [
    a.user,
    a.puzzle,
    a.picks === undefined ? [11, 12, 13, 14, 15] : a.picks,
    81.5,
    a.result ?? 1,
    1000,
    a.change ?? 16,
    a.start ?? 1200,
    a.start ?? 1200,
    a.puzzleChange ?? -12,
  ];
  const record = async (tx: Transaction, a: Args) => (await tx.query<{ rated: boolean }>(CALL, args(a))).rows[0].rated;

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player's first attempt is stored, starts their puzzle rating at 1000 plus the change, and rates a new puzzle from its start", async () => {
    const me = await newPlayer(db);
    const puzzle = ownPuzzle();
    const out = await asCaller(db, { as: "server" }, async (tx) => ({
      rated: await record(tx, { user: me, puzzle, result: 1, change: 16, start: 1200, puzzleChange: -12 }),
      attempts: await attemptsOf(tx, me),
      solver: await solverRow(tx, me),
      puzzle: await puzzleRow(tx, puzzle),
    }));
    assert.deepEqual(out, {
      rated: true,
      attempts: [{ puzzle_id: puzzle, picks: [11, 12, 13, 14, 15], result: 1, rating_change: 16 }],
      solver: { rating: 1016, wins: 1, losses: 0 },
      puzzle: { rating: 1188, plays: 1, wins: 1, draws: 0, losses: 0 },
    });
  });

  test("a loss on a puzzle already rated adds to the stored ratings: the player's falls, the puzzle's rises, one more play", async () => {
    const me = await newPlayer(db);
    const puzzle = await ratedPuzzle(db, 1500, 3);
    await db.query(
      "insert into public.ratings (user_id, format, rating, wins, losses) values ($1, 'perfect-team', 1100, 2, 1)",
      [me],
    );
    const out = await asCaller(db, { as: "server" }, async (tx) => ({
      rated: await record(tx, { user: me, puzzle, result: 0, change: -9, start: 9999, puzzleChange: 7 }),
      solver: await solverRow(tx, me),
      puzzle: await puzzleRow(tx, puzzle),
    }));
    // The stored puzzle rating is used; the start rating (9999) only counts for a puzzle with no row.
    assert.deepEqual(out, {
      rated: true,
      solver: { rating: 1091, wins: 2, losses: 2 },
      puzzle: { rating: 1507, plays: 4, wins: 0, draws: 0, losses: 1 },
    });
  });

  test("a draw counts as a draw on the puzzle and neither a win nor a loss for the player", async () => {
    const me = await newPlayer(db);
    const puzzle = await ratedPuzzle(db, 1000, 1);
    const out = await asCaller(db, { as: "server" }, async (tx) => ({
      rated: await record(tx, { user: me, puzzle, result: 0.5, change: 0, puzzleChange: 0 }),
      solver: await solverRow(tx, me),
      puzzle: await puzzleRow(tx, puzzle),
    }));
    assert.deepEqual(out, {
      rated: true,
      solver: { rating: 1000, wins: 0, losses: 0 },
      puzzle: { rating: 1000, plays: 2, wins: 0, draws: 1, losses: 0 },
    });
  });

  // ── Sad path: not allowed ─────────────────────────────────────────────────────

  test("a second attempt at the same puzzle returns false and changes nothing: attempt, player rating and puzzle as before", async () => {
    const me = await newPlayer(db);
    const puzzle = await ratedPuzzle(db, 1400, 2);
    await storedAttempt(db, me, puzzle);
    await db.query(
      "insert into public.ratings (user_id, format, rating, wins, losses) values ($1, 'perfect-team', 1016, 1, 0)",
      [me],
    );
    const out = await asCaller(db, { as: "server" }, async (tx) => ({
      rated: await record(tx, { user: me, puzzle, picks: [6, 7, 8, 9, 10], result: 1, change: 30, puzzleChange: -30 }),
      attempts: await attemptsOf(tx, me),
      solver: await solverRow(tx, me),
      puzzle: await puzzleRow(tx, puzzle),
    }));
    assert.deepEqual(out, {
      rated: false,
      attempts: [{ puzzle_id: puzzle, picks: [1, 2, 3, 4, 5], result: 1, rating_change: 16 }],
      solver: { rating: 1016, wins: 1, losses: 0 },
      puzzle: { rating: 1400, plays: 2, wins: 0, draws: 0, losses: 0 },
    });
  });

  test("visitors and players have no permission to run record_puzzle_attempt", async () => {
    assert.deepEqual(await executeGrants(db, SIGNATURE), { anon: false, authenticated: false });
  });

  test("a player or visitor calling record_puzzle_attempt is refused and nothing is stored", async () => {
    const me = await newPlayer(db);
    const puzzle = ownPuzzle();
    for (const caller of [{ as: "player" as const, userId: me }, { as: "visitor" as const }]) {
      const out = await asCaller(db, caller, async (tx) => ({
        error: await attempt(tx, CALL, args({ user: me, puzzle, change: 500 })),
        attempts: await attemptsOf(tx, me),
        solver: await solverRow(tx, me),
        puzzle: await puzzleRow(tx, puzzle),
      }));
      assert.match(out.error ?? "", /permission denied for function record_puzzle_attempt/, caller.as);
      assert.deepEqual([out.attempts, out.solver, out.puzzle], [[], null, null], caller.as);
    }
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an attempt for an account that doesn't exist is refused, and no puzzle rating is made for it", async () => {
    const nobody = randomUUID();
    const puzzle = ownPuzzle();
    const out = await asCaller(db, { as: "server" }, async (tx) => ({
      error: await attempt(tx, CALL, args({ user: nobody, puzzle })),
      puzzle: await puzzleRow(tx, puzzle),
    }));
    assert.match(out.error ?? "", /puzzle_attempts_user_id_fkey/);
    assert.equal(out.puzzle, null);
  });

  test("no picks or no puzzle id is refused, and the player's rating and attempts are unchanged", async () => {
    const me = await newPlayer(db);
    const out = await asCaller(db, { as: "server" }, async (tx) => ({
      errors: [
        await attempt(tx, CALL, args({ user: me, puzzle: ownPuzzle(), picks: null })),
        await attempt(tx, CALL, args({ user: me, puzzle: null as unknown as string })),
      ],
      attempts: await attemptsOf(tx, me),
      solver: await solverRow(tx, me),
    }));
    assert.match(out.errors[0] ?? "", /null value in column "picks"/);
    assert.match(out.errors[1] ?? "", /null value in column "puzzle_id"/);
    assert.deepEqual([out.attempts, out.solver], [[], null]);
  });
});
