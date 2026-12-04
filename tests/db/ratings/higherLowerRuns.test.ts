/**
 * public.higher_lower_runs (db/schema/03-ratings.sql): finished Higher or
 * Lower runs, for the best-streak board. Everyone reads it (the board); only
 * the server writes it (/api/higher-lower replays the guesses first). A day's
 * run counts once a player (unique per player and day where daily); endless
 * runs all count. A player who could write it could post any streak.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";
import { storedRun } from "../../helpers/dbTrust/puzzles";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/higherLowerRuns", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const insertRun = (userId: string, daily: boolean, streak: number, day = "2026-12-03") =>
    `insert into public.higher_lower_runs (user_id, daily, day, seed, streak)
   values ('${userId}', ${daily}, '${day}', '${daily ? `hl-${day}` : "hl-x-abcdefgh"}', ${streak})`;
  const runsOf = (tx: Transaction, userId: string) =>
    readAsOwner<{ daily: boolean; day: string; streak: number }>(
      tx,
      "select daily, day, streak from public.higher_lower_runs where user_id = $1 order by id",
      [userId],
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("visitors and players can read anyone's runs (the best-streak board)", async () => {
    const runner = await newPlayer(db);
    await storedRun(db, runner, { streak: 17 });
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const r = await asCaller(db, caller, (tx) =>
        tx.query<{ streak: number }>("select streak from public.higher_lower_runs where user_id = $1", [runner]),
      );
      assert.deepEqual(r.rows, [{ streak: 17 }], caller.as);
    }
  });

  test("the server records a day's run and any number of endless runs on the same day", async () => {
    const me = await newPlayer(db);
    const stored = await asCaller(db, { as: "server" }, async (tx) => {
      await tx.query(insertRun(me, true, 6));
      await tx.query(insertRun(me, false, 3));
      await tx.query(insertRun(me, false, 9));
      return runsOf(tx, me);
    });
    assert.deepEqual(stored, [
      { daily: true, day: "2026-12-03", streak: 6 },
      { daily: false, day: "2026-12-03", streak: 3 },
      { daily: false, day: "2026-12-03", streak: 9 },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't post a run for themselves: refused, nothing stored", async () => {
    const me = await newPlayer(db);
    const { error, stored } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      error: await attempt(tx, insertRun(me, false, 99)),
      stored: await runsOf(tx, me),
    }));
    assert.match(error ?? "", /permission denied for table higher_lower_runs/);
    assert.deepEqual(stored, []);
  });

  test("a player can't raise their streak or delete a rival's run: refused, both unchanged", async () => {
    const me = await newPlayer(db);
    const rival = await newPlayer(db);
    await storedRun(db, me, { streak: 2 });
    await storedRun(db, rival, { streak: 30 });
    const { errors, mine, theirs } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      errors: [
        await attempt(tx, "update public.higher_lower_runs set streak = 99 where user_id = $1", [me]),
        await attempt(tx, "delete from public.higher_lower_runs where user_id = $1", [rival]),
      ],
      mine: await runsOf(tx, me),
      theirs: await runsOf(tx, rival),
    }));
    for (const e of errors) assert.match(e ?? "", /permission denied for table higher_lower_runs/);
    assert.deepEqual(mine, [{ daily: true, day: "2026-12-03", streak: 2 }]);
    assert.deepEqual(theirs, [{ daily: true, day: "2026-12-03", streak: 30 }]);
  });

  test("a visitor can't post a run: refused, nothing stored", async () => {
    const someone = await newPlayer(db);
    const { error, stored } = await asCaller(db, { as: "visitor" }, async (tx) => ({
      error: await attempt(tx, insertRun(someone, true, 5)),
      stored: await runsOf(tx, someone),
    }));
    assert.match(error ?? "", /permission denied for table higher_lower_runs/);
    assert.deepEqual(stored, []);
  });

  test("a second day's run on the same day is refused: only the first counts", async () => {
    const me = await newPlayer(db);
    await storedRun(db, me, { daily: true, day: "2026-12-03", streak: 4 });
    const { error, stored } = await asCaller(db, { as: "server" }, async (tx) => ({
      error: await attempt(tx, insertRun(me, true, 12, "2026-12-03")),
      stored: await runsOf(tx, me),
    }));
    assert.match(error ?? "", /higher_lower_runs_daily_idx/);
    assert.deepEqual(stored, [{ daily: true, day: "2026-12-03", streak: 4 }]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a negative streak, a run for an account that doesn't exist, or one with no seed is refused", async () => {
    const me = await newPlayer(db);
    const nobody = randomUUID();
    const { errors, mine, theirs } = await asCaller(db, { as: "server" }, async (tx) => ({
      errors: [
        await attempt(tx, insertRun(me, false, -1)),
        await attempt(tx, insertRun(nobody, false, 3)),
        await attempt(
          tx,
          "insert into public.higher_lower_runs (user_id, daily, day, seed, streak) values ($1, false, '2026-12-03', null, 3)",
          [me],
        ),
      ],
      mine: await runsOf(tx, me),
      theirs: await runsOf(tx, nobody),
    }));
    assert.match(errors[0] ?? "", /higher_lower_runs_streak_check/);
    assert.match(errors[1] ?? "", /higher_lower_runs_user_id_fkey/);
    assert.match(errors[2] ?? "", /null value in column "seed"/);
    assert.deepEqual(mine, []);
    assert.deepEqual(theirs, []);
  });
});
