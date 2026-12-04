/**
 * public.puzzle_attempts (db/schema/03-ratings.sql): a player's rated attempt
 * at a Perfect Team puzzle, one per player and puzzle (the first try). Server
 * only: written through record_puzzle_attempt() (recordPuzzleAttempt.test.ts),
 * read by the server to skip puzzles a player has done (nextPuzzle). A player
 * who could write it could mark a puzzle as done, or drop a bad attempt to be
 * rated again.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt } from "../../helpers/dbTrust/gamesRatingsFranchise";
import { attemptsOf, ownPuzzle, storedAttempt } from "../../helpers/dbTrust/puzzles";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/puzzleAttempts", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const insertAttempt = (puzzleId: string, userId: string, picks: string | null = "{1,2,3,4,5}") =>
    `insert into public.puzzle_attempts
     (user_id, puzzle_id, picks, score, result, rating_before, rating_change, puzzle_rating_before)
   values ('${userId}', '${puzzleId}', ${picks === null ? "null" : `'${picks}'`}, 70, 0, 1000, -16, 1200)`;

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads which of a handful of puzzles a player has already done", async () => {
    const me = await newPlayer(db);
    const [done, open] = [ownPuzzle(), ownPuzzle()];
    await storedAttempt(db, me, done);
    const rows = await asCaller(
      db,
      { as: "server" },
      async (tx) =>
        (
          await tx.query("select puzzle_id from public.puzzle_attempts where user_id = $1 and puzzle_id = any($2)", [
            me,
            [done, open],
          ])
        ).rows,
    );
    assert.deepEqual(rows, [{ puzzle_id: done }]);
  });

  test("an account's attempts go when its profile is deleted", async () => {
    const me = await newPlayer(db);
    await storedAttempt(db, me, ownPuzzle());
    const left = await asCaller(db, { as: "server" }, async (tx) => {
      await tx.query("delete from public.profiles where id = $1", [me]);
      return attemptsOf(tx, me);
    });
    assert.deepEqual(left, []);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't read even their own attempts, and a visitor can't read any (permission denied)", async () => {
    const me = await newPlayer(db);
    await storedAttempt(db, me, ownPuzzle());
    for (const caller of [{ as: "player" as const, userId: me }, { as: "visitor" as const }]) {
      const error = await asCaller(db, caller, (tx) =>
        attempt(tx, "select puzzle_id from public.puzzle_attempts where user_id = $1", [me]),
      );
      assert.match(error ?? "", /permission denied for table puzzle_attempts/, caller.as);
    }
  });

  test("a player can't mark a puzzle done for themselves: refused, nothing stored", async () => {
    const me = await newPlayer(db);
    const { error, stored } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      error: await attempt(tx, insertAttempt(ownPuzzle(), me)),
      stored: await attemptsOf(tx, me),
    }));
    assert.match(error ?? "", /permission denied for table puzzle_attempts/);
    assert.deepEqual(stored, []);
  });

  test("a player can't delete or rewrite their rated attempt to be rated again: refused, the attempt is unchanged", async () => {
    const me = await newPlayer(db);
    const puzzle = ownPuzzle();
    await storedAttempt(db, me, puzzle);
    const { errors, stored } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      errors: [
        await attempt(tx, "delete from public.puzzle_attempts where user_id = $1", [me]),
        await attempt(tx, "update public.puzzle_attempts set result = 1, rating_change = 99 where user_id = $1", [me]),
      ],
      stored: await attemptsOf(tx, me),
    }));
    for (const e of errors) assert.match(e ?? "", /permission denied for table puzzle_attempts/);
    assert.deepEqual(stored, [{ puzzle_id: puzzle, picks: [1, 2, 3, 4, 5], result: 1, rating_change: 16 }]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a second attempt at the same puzzle, one for an account that doesn't exist, or one with no picks is refused", async () => {
    const me = await newPlayer(db);
    const puzzle = ownPuzzle();
    await storedAttempt(db, me, puzzle);
    const nobody = randomUUID();
    const { errors, mine, theirs } = await asCaller(db, { as: "server" }, async (tx) => ({
      errors: [
        await attempt(tx, insertAttempt(puzzle, me)),
        await attempt(tx, insertAttempt(ownPuzzle(), nobody)),
        await attempt(tx, insertAttempt(ownPuzzle(), me, null)),
      ],
      mine: await attemptsOf(tx, me),
      theirs: await attemptsOf(tx, nobody),
    }));
    assert.match(errors[0] ?? "", /puzzle_attempts_pkey/);
    assert.match(errors[1] ?? "", /puzzle_attempts_user_id_fkey/);
    assert.match(errors[2] ?? "", /null value in column "picks"/);
    assert.deepEqual(mine, [{ puzzle_id: puzzle, picks: [1, 2, 3, 4, 5], result: 1, rating_change: 16 }]);
    assert.deepEqual(theirs, []);
  });
});
