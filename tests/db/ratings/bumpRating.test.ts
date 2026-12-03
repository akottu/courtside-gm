/**
 * bump_rating(p_user, p_format, p_change, p_won) (db/schema/03-ratings.sql):
 * the server moves a player's rating in one statement after a rated game
 * (src/server/cpuRating.ts), so two games finishing at once can't overwrite
 * each other. Server only: a browser that could call it would set its own rating.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, executeGrants, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/bumpRating", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const bump = async (tx: Transaction, user: string, format: string | null, change: number | null, won: boolean) =>
    (await tx.query<{ r: number }>("select public.bump_rating($1, $2, $3, $4) as r", [user, format, change, won]))
      .rows[0].r;
  type Stored = { rating: number; wins: number; losses: number };
  const stored = (tx: Transaction, user: string, format: string) =>
    readAsOwner<Stored>(tx, "select rating, wins, losses from public.ratings where user_id = $1 and format = $2", [
      user,
      format,
    ]);

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player's first rated win starts them at 1000 plus the change, one win, and returns the new rating", async () => {
    const me = await newPlayer(db);
    const { after, row } = await asCaller(db, { as: "server" }, async (tx) => ({
      after: await bump(tx, me, "blacktop", 16, true),
      row: await stored(tx, me, "blacktop"),
    }));
    assert.equal(after, 1016);
    assert.deepEqual(row, [{ rating: 1016, wins: 1, losses: 0 }]);
  });

  test("a rated loss adds the (negative) change to the stored rating and one loss, leaving other modes alone", async () => {
    const me = await newPlayer(db);
    await db.query(
      "insert into public.ratings (user_id, format, rating, wins, losses) values ($1, 'cpu', 1200, 5, 2), ($1, 'deficit', 900, 1, 1)",
      [me],
    );
    const { after, cpu, deficit } = await asCaller(db, { as: "server" }, async (tx) => ({
      after: await bump(tx, me, "cpu", -14, false),
      cpu: await stored(tx, me, "cpu"),
      deficit: await stored(tx, me, "deficit"),
    }));
    assert.equal(after, 1186);
    assert.deepEqual(cpu, [{ rating: 1186, wins: 5, losses: 3 }]);
    assert.deepEqual(deficit, [{ rating: 900, wins: 1, losses: 1 }]);
  });

  test("two bumps in a row both count (the second adds to the first, not to the old rating)", async () => {
    const me = await newPlayer(db);
    const row = await asCaller(db, { as: "server" }, async (tx) => {
      await bump(tx, me, "cpu", 10, true);
      await bump(tx, me, "cpu", 12, true);
      return stored(tx, me, "cpu");
    });
    assert.deepEqual(row, [{ rating: 1022, wins: 2, losses: 0 }]);
  });

  // ── Sad path: not allowed ─────────────────────────────────────────────────────

  test("visitors and players have no permission to run bump_rating", async () => {
    assert.deepEqual(await executeGrants(db, "public.bump_rating(uuid, text, integer, boolean)"), {
      anon: false,
      authenticated: false,
    });
  });

  test("a player calling bump_rating on themselves is refused and their rating is unchanged", async () => {
    const me = await newPlayer(db);
    await db.query("insert into public.ratings (user_id, format, rating) values ($1, 'cpu', 1000)", [me]);
    for (const caller of [{ as: "player" as const, userId: me }, { as: "visitor" as const }]) {
      const { error, row } = await asCaller(db, caller, async (tx) => ({
        error: await attempt(tx, "select public.bump_rating($1, 'cpu', 500, true)", [me]),
        row: await stored(tx, me, "cpu"),
      }));
      assert.match(error ?? "", /permission denied for function bump_rating/, caller.as);
      assert.deepEqual(row, [{ rating: 1000, wins: 0, losses: 0 }], caller.as);
    }
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a rating for an account that doesn't exist is refused (no profile)", async () => {
    const nobody = randomUUID();
    const error = await asCaller(db, { as: "server" }, (tx) =>
      attempt(tx, "select public.bump_rating($1, 'cpu', 10, true)", [nobody]),
    );
    assert.match(error ?? "", /ratings_user_id_fkey/);
  });

  test("no change or no mode is refused, and the stored rating is unchanged", async () => {
    const me = await newPlayer(db);
    await db.query("insert into public.ratings (user_id, format, rating) values ($1, 'cpu', 1100)", [me]);
    const { errors, row } = await asCaller(db, { as: "server" }, async (tx) => ({
      errors: [
        await attempt(tx, "select public.bump_rating($1, 'cpu', null, true)", [me]),
        await attempt(tx, "select public.bump_rating($1, null, 10, true)", [me]),
      ],
      row: await stored(tx, me, "cpu"),
    }));
    assert.match(errors[0] ?? "", /null value in column "rating"/);
    assert.match(errors[1] ?? "", /null value in column "format"/);
    assert.deepEqual(row, [{ rating: 1100, wins: 0, losses: 0 }]);
  });
});
