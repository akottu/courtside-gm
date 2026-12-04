/**
 * public.puzzle_ratings (db/schema/03-ratings.sql): each Perfect Team puzzle's
 * rating and its solvers' wins, draws and losses. Server only: the server
 * stores a puzzle's start rating when it's first offered
 * (src/server/perfectPuzzles.ts, an upsert as service_role) and moves it
 * through record_puzzle_attempt(). A player who could write it could make a
 * puzzle easy to beat; one who could read it would see nothing they need.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt } from "../../helpers/dbTrust/gamesRatingsFranchise";
import { ownPuzzle, puzzleRow, ratedPuzzle } from "../../helpers/dbTrust/puzzles";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/puzzleRatings", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server stores a newly offered puzzle's start rating, with no plays yet, and reads it back", async () => {
    const id = ownPuzzle();
    const rows = await asCaller(db, { as: "server" }, async (tx) => {
      await tx.query(
        "insert into public.puzzle_ratings (puzzle_id, rating) values ($1, 1450) on conflict (puzzle_id) do nothing",
        [id],
      );
      return (
        await tx.query("select rating, plays, wins, draws, losses from public.puzzle_ratings where puzzle_id = $1", [
          id,
        ])
      ).rows;
    });
    assert.deepEqual(rows, [{ rating: 1450, plays: 0, wins: 0, draws: 0, losses: 0 }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("visitors and players can't read puzzle ratings (permission denied)", async () => {
    const id = await ratedPuzzle(db, 1300);
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const error = await asCaller(db, caller, (tx) =>
        attempt(tx, "select rating from public.puzzle_ratings where puzzle_id = $1", [id]),
      );
      assert.match(error ?? "", /permission denied for table puzzle_ratings/, caller.as);
    }
  });

  test("a player can't make a puzzle easier, add one, or delete one: refused and the row is unchanged", async () => {
    const id = await ratedPuzzle(db, 1300, 4);
    const fresh = ownPuzzle();
    const { errors, row, added } = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => ({
      errors: [
        await attempt(tx, "update public.puzzle_ratings set rating = 100 where puzzle_id = $1", [id]),
        await attempt(tx, "insert into public.puzzle_ratings (puzzle_id, rating) values ($1, 100)", [fresh]),
        await attempt(tx, "delete from public.puzzle_ratings where puzzle_id = $1", [id]),
      ],
      row: await puzzleRow(tx, id),
      added: await puzzleRow(tx, fresh),
    }));
    for (const e of errors) assert.match(e ?? "", /permission denied for table puzzle_ratings/);
    assert.deepEqual(row, { rating: 1300, plays: 4, wins: 0, draws: 0, losses: 0 });
    assert.equal(added, null);
  });

  test("a visitor can't store a puzzle rating: refused, nothing stored", async () => {
    const id = ownPuzzle();
    const { error, row } = await asCaller(db, { as: "visitor" }, async (tx) => ({
      error: await attempt(tx, "insert into public.puzzle_ratings (puzzle_id, rating) values ($1, 100)", [id]),
      row: await puzzleRow(tx, id),
    }));
    assert.match(error ?? "", /permission denied for table puzzle_ratings/);
    assert.equal(row, null);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a second row for the same puzzle, or a row with no rating, is refused and the stored one is unchanged", async () => {
    const id = await ratedPuzzle(db, 1300);
    const { errors, row } = await asCaller(db, { as: "server" }, async (tx) => ({
      errors: [
        await attempt(tx, "insert into public.puzzle_ratings (puzzle_id, rating) values ($1, 900)", [id]),
        await attempt(tx, "insert into public.puzzle_ratings (puzzle_id, rating) values ($1, null)", [ownPuzzle()]),
      ],
      row: await puzzleRow(tx, id),
    }));
    assert.match(errors[0] ?? "", /puzzle_ratings_pkey/);
    assert.match(errors[1] ?? "", /null value in column "rating"/);
    assert.deepEqual(row, { rating: 1300, plays: 0, wins: 0, draws: 0, losses: 0 });
  });
});
