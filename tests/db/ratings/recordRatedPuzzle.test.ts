/**
 * record_rated_puzzle(...) (db/schema/03-ratings.sql): the server rates a
 * first try at a daily puzzle (src/server/dailyRatings.ts): the try is kept,
 * the player's rating in that puzzle's format and the puzzle's own rating
 * move together, once. Server only. Each test uses its own player and a
 * puzzle id only it uses.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, executeGrants, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("ratings/recordRatedPuzzle", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const SIG =
    "public.record_rated_puzzle(text, uuid, text, integer[], real, real, integer, integer, integer, integer, integer)";
  const rate = async (tx: Transaction, format: string, user: string, puzzle: string, result: number, change: number) =>
    (
      await tx.query<{ r: boolean }>(
        "select public.record_rated_puzzle($1, $2, $3, '{1,2}', 7, $4, 1000, $5, 1000, 1000, $6) as r",
        [format, user, puzzle, result, change, -change],
      )
    ).rows[0].r;
  const ratingOf = (tx: Transaction, user: string, format: string) =>
    readAsOwner<{ rating: number; wins: number; losses: number }>(
      tx,
      "select rating, wins, losses from public.ratings where user_id = $1 and format = $2",
      [user, format],
    );
  const puzzleOf = (tx: Transaction, id: string) =>
    readAsOwner<{ rating: number; plays: number; wins: number; draws: number; losses: number }>(
      tx,
      "select rating, plays, wins, draws, losses from public.puzzle_ratings where puzzle_id = $1",
      [id],
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a first try moves the player's rating in that format and the puzzle's the other way", async () => {
    const me = await newPlayer(db);
    const puzzle = `connections:${randomUUID()}`;
    const r = await asCaller(db, { as: "server" }, async (tx) => ({
      rated: await rate(tx, "connections", me, puzzle, 1, 16),
      mine: await ratingOf(tx, me, "connections"),
      other: await ratingOf(tx, me, "perfect-team"),
      puzzle: await puzzleOf(tx, puzzle),
    }));
    assert.equal(r.rated, true);
    assert.deepEqual(r.mine, [{ rating: 1016, wins: 1, losses: 0 }]);
    assert.deepEqual(r.other, []);
    assert.deepEqual(r.puzzle, [{ rating: 984, plays: 1, wins: 1, draws: 0, losses: 0 }]);
  });

  test("a draw counts on the puzzle, and neither as a win nor a loss for the player", async () => {
    const me = await newPlayer(db);
    const puzzle = `starting-grid:${randomUUID()}`;
    const r = await asCaller(db, { as: "server" }, async (tx) => {
      await rate(tx, "starting-grid", me, puzzle, 0.5, 3);
      return { mine: await ratingOf(tx, me, "starting-grid"), puzzle: await puzzleOf(tx, puzzle) };
    });
    assert.deepEqual(r.mine, [{ rating: 1003, wins: 0, losses: 0 }]);
    assert.deepEqual(r.puzzle, [{ rating: 997, plays: 1, wins: 0, draws: 1, losses: 0 }]);
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("a second try at the same puzzle changes nothing and says so", async () => {
    const me = await newPlayer(db);
    const puzzle = `higher-lower:${randomUUID()}`;
    const r = await asCaller(db, { as: "server" }, async (tx) => {
      await rate(tx, "higher-lower", me, puzzle, 0, -12);
      return {
        again: await rate(tx, "higher-lower", me, puzzle, 1, 20),
        mine: await ratingOf(tx, me, "higher-lower"),
        puzzle: await puzzleOf(tx, puzzle),
      };
    });
    assert.equal(r.again, false);
    assert.deepEqual(r.mine, [{ rating: 988, wins: 0, losses: 1 }]);
    assert.equal(r.puzzle[0].plays, 1);
  });

  // ── Invalid ───────────────────────────────────────────────────────────────────

  test("only the server can run it", async () => {
    assert.deepEqual(await executeGrants(db, SIG), { anon: false, authenticated: false });
    const me = await newPlayer(db);
    const err = await asCaller(db, { as: "player", userId: me }, (tx) =>
      attempt(tx, "select public.record_rated_puzzle('connections', $1, 'x', '{}', 0, 1, 1000, 500, 1000, 1000, 0)", [
        me,
      ]),
    );
    assert.match(err ?? "", /permission denied/);
  });
});
