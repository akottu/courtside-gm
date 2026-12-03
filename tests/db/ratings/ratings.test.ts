/**
 * public.ratings (db/schema/03-ratings.sql): each player's rating per mode.
 * Everyone reads it (rating standings); only the server writes it, through
 * bump_rating() (bumpRating.test.ts). A player must not be able to write a rating.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/ratings", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** A player with a stored Standard rating (as the server would have left it). */
  async function ratedPlayer(rating = 1000): Promise<string> {
    const id = await newPlayer(db);
    await db.query("insert into public.ratings (user_id, format, rating, wins, losses) values ($1, 'cpu', $2, 3, 2)", [
      id,
      rating,
    ]);
    return id;
  }
  const storedRatings = (tx: Transaction, userId: string) =>
    readAsOwner<{ format: string; rating: number; wins: number }>(
      tx,
      "select format, rating, wins from public.ratings where user_id = $1 order by format",
      [userId],
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("visitors and players can read anyone's rating", async () => {
    const rated = await ratedPlayer(1234);
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const r = await asCaller(db, caller, (tx) =>
        tx.query<{ rating: number }>("select rating from public.ratings where user_id = $1", [rated]),
      );
      assert.deepEqual(r.rows, [{ rating: 1234 }], caller.as);
    }
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't raise their own rating: it is unchanged", async () => {
    const me = await ratedPlayer(1000);
    const stored = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(tx, "update public.ratings set rating = 2500, wins = 99 where user_id = $1", [me]);
      return storedRatings(tx, me);
    });
    assert.deepEqual(stored, [{ format: "cpu", rating: 1000, wins: 3 }]);
  });

  test("a player can't give themselves a rating in a new mode: refused, nothing stored", async () => {
    const me = await ratedPlayer();
    const { error, stored } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      error: await attempt(tx, "insert into public.ratings (user_id, format, rating) values ($1, 'blacktop', 2500)", [
        me,
      ]),
      stored: await storedRatings(tx, me),
    }));
    assert.match(error ?? "", /permission denied/);
    assert.deepEqual(stored, [{ format: "cpu", rating: 1000, wins: 3 }]);
  });

  test("a player can't reset a rival's rating by deleting it", async () => {
    const rival = await ratedPlayer(1800);
    const stored = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => {
      await attempt(tx, "delete from public.ratings where user_id = $1", [rival]);
      return storedRatings(tx, rival);
    });
    assert.deepEqual(stored, [{ format: "cpu", rating: 1800, wins: 3 }]);
  });

  test("a visitor can't write a rating: refused, nothing stored", async () => {
    const someone = await newPlayer(db);
    const { error, stored } = await asCaller(db, { as: "visitor" }, async (tx) => ({
      error: await attempt(tx, "insert into public.ratings (user_id, format, rating) values ($1, 'cpu', 2500)", [
        someone,
      ]),
      stored: await storedRatings(tx, someone),
    }));
    assert.match(error ?? "", /permission denied/);
    assert.deepEqual(stored, []);
  });

  // Invalid input: n/a. The browser writes nothing here; the server's writes go
  // through bump_rating(), whose bad arguments are in bumpRating.test.ts.
});
