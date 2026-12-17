/**
 * public.achievement_unlocks and public.achievement_progress (db/schema/07-economy.sql): the
 * achievements the server has recorded for each GM, for good, and its running totals. Only the
 * server writes them (src/server/achievementsServer.ts, from the bot pass): a GM reads their own
 * unlocks and nothing else, so nobody can give themselves an unlock (they decide Premium purchases)
 * or read another's progress.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt } from "../../helpers/dbTrust/gamesRatingsFranchise";

describe("economy/achievements", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const AT = "2026-12-01T12:00:00Z";
  async function unlock(userId: string, id: string): Promise<void> {
    await db.query(
      "insert into public.achievement_unlocks (user_id, achievement_id, unlocked_at) values ($1, $2, $3)",
      [userId, id, AT],
    );
  }
  async function progress(userId: string): Promise<void> {
    await db.query("insert into public.achievement_progress (user_id, totals, last_at) values ($1, $2, $3)", [
      userId,
      JSON.stringify({ played: 3 }),
      AT,
    ]);
  }
  const unlockIds = async (userId: string) =>
    (
      await db.query<{ achievement_id: string }>(
        "select achievement_id from public.achievement_unlocks where user_id = $1 order by achievement_id",
        [userId],
      )
    ).rows.map((r) => r.achievement_id);

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server records unlocks and progress; a GM reads their own unlocks", async () => {
    const me = await newPlayer(db);
    await unlock(me, "won-1");
    await unlock(me, "played-1");
    await progress(me);
    const seen = await asCaller(db, { as: "player", userId: me }, (tx) =>
      tx.query("select achievement_id from public.achievement_unlocks order by achievement_id"),
    );
    assert.deepEqual(seen.rows, [{ achievement_id: "played-1" }, { achievement_id: "won-1" }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a GM can't see another GM's unlocks, and a visitor can't read them at all", async () => {
    await unlock(await newPlayer(db), "won-1");
    const asGm = await asCaller(db, { as: "player", userId: await newPlayer(db) }, (tx) =>
      tx.query("select 1 from public.achievement_unlocks"),
    );
    const asVisitor = await asCaller(db, { as: "visitor" }, (tx) =>
      attempt(tx, "select 1 from public.achievement_unlocks"),
    );
    assert.equal(asGm.rows.length, 0);
    assert.match(asVisitor ?? "", /permission denied/);
  });

  test("a GM can't give themselves an unlock, change or remove one: refused, nothing changed", async () => {
    const me = await newPlayer(db);
    await unlock(me, "won-1");
    const errors = await asCaller(db, { as: "player", userId: me }, async (tx) => [
      await attempt(
        tx,
        "insert into public.achievement_unlocks (user_id, achievement_id, unlocked_at) values ($1, 'pools-10x10', now())",
        [me],
      ),
      await attempt(tx, "update public.achievement_unlocks set achievement_id = 'pools-10x10' where user_id = $1", [
        me,
      ]),
      await attempt(tx, "delete from public.achievement_unlocks where user_id = $1", [me]),
    ]);
    for (const e of errors) assert.match(e ?? "", /permission denied/);
    assert.deepEqual(await unlockIds(me), ["won-1"]);
  });

  test("a GM can't read or write progress, theirs or anyone's", async () => {
    const me = await newPlayer(db);
    await progress(me);
    const errors = await asCaller(db, { as: "player", userId: me }, async (tx) => [
      await attempt(tx, "select * from public.achievement_progress"),
      await attempt(tx, "update public.achievement_progress set back_paid = true where user_id = $1", [me]),
    ]);
    for (const e of errors) assert.match(e ?? "", /permission denied/);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("the same unlock twice is refused (the first kept); an unknown GM or a missing time is refused", async () => {
    const me = await newPlayer(db);
    await unlock(me, "won-1");
    const tries = async (sql: string, params: unknown[] = []) => {
      try {
        await db.query(sql, params);
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    };
    const errors = [
      await tries(
        "insert into public.achievement_unlocks (user_id, achievement_id, unlocked_at) values ($1, 'won-1', now())",
        [me],
      ),
      await tries(
        "insert into public.achievement_unlocks (user_id, achievement_id, unlocked_at) values ('00000000-0000-0000-0000-00000000dead', 'won-1', now())",
      ),
      await tries("insert into public.achievement_unlocks (user_id, achievement_id) values ($1, 'played-1')", [me]),
      await tries("insert into public.achievement_progress (user_id, totals) values ($1, null)", [me]),
    ];
    assert.match(errors[0] ?? "", /duplicate key/);
    assert.match(errors[1] ?? "", /foreign key/);
    assert.match(errors[2] ?? "", /null value/);
    assert.match(errors[3] ?? "", /null value/);
    assert.deepEqual(await unlockIds(me), ["won-1"]);
  });
});
