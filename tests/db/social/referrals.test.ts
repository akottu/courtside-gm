/**
 * Table public.referrals (db/schema/06-social.sql): who invited whom from an
 * invite link. Server only (row-level security on, no policies, no grants to
 * anon or authenticated): /api/account/referral records it, src/server/rewards
 * pays it. One row per invited player, never inviting yourself, and gone when
 * either player is deleted.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, player, selectAs, server, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/referrals", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const RECORD = "insert into public.referrals (user_id, referrer_id) values ($1, $2)";

  /** Starting state: `me` was invited by `inviter`. */
  const invited = (me: string, inviter: string) => db.query(RECORD, [me, inviter]);

  /** Ending state: who the stored row says invited `me` (null for no row). */
  const inviterOf = async (me: string) =>
    (await db.query<{ referrer_id: string }>("select referrer_id from public.referrals where user_id = $1", [me]))
      .rows[0]?.referrer_id ?? null;

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server records who invited a player", async () => {
    const [inviter, me] = [await newPlayer(db), await newPlayer(db)];
    const rows = await asCaller(db, server, async (tx) => {
      await tx.query(RECORD, [me, inviter]);
      return (await tx.query("select user_id, referrer_id from public.referrals where user_id = $1", [me])).rows;
    });
    assert.deepEqual(rows, [{ user_id: me, referrer_id: inviter }]);
  });

  test("one player may invite several", async () => {
    const [inviter, a, b] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    await invited(a, inviter);
    await invited(b, inviter);
    assert.deepEqual([await inviterOf(a), await inviterOf(b)], [inviter, inviter]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a second inviter for the same player is refused and the first stays", async () => {
    const [first, second, me] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    await invited(me, first);
    const err = await failureOf(db, server, RECORD, [me, second]);
    assert.match(err ?? "", /duplicate key/);
    assert.equal(await inviterOf(me), first);
  });

  test("a player or visitor sees no referral, even their own", async () => {
    const [inviter, me] = [await newPlayer(db), await newPlayer(db)];
    await invited(me, inviter);
    for (const caller of [player(me), player(inviter), visitor]) {
      // Refused outright today (no grant); a grant without a policy would show no rows either.
      const seen = await selectAs(db, caller, "select * from public.referrals where user_id = $1", [me]).catch(
        (e: Error) => e.message,
      );
      assert.ok(typeof seen === "string" ? /permission denied/.test(seen) : seen.length === 0, JSON.stringify(seen));
    }
  });

  test("a player can't record, change or remove a referral", async () => {
    const [inviter, other, me] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    await invited(other, inviter);
    for (const [sql, params] of [
      [RECORD, [me, inviter]],
      ["update public.referrals set referrer_id = $2 where user_id = $1", [other, me]],
      ["delete from public.referrals where user_id = $1", [other]],
    ] as const) {
      assert.match((await failureOf(db, player(me), sql, [...params])) ?? "", /permission denied/, sql);
    }
    assert.equal(await inviterOf(me), null);
    assert.equal(await inviterOf(other), inviter);
  });

  test("deleting either player removes the referral", async () => {
    const [inviterA, meA, inviterB, meB] = await Promise.all([1, 2, 3, 4].map(() => newPlayer(db)));
    await invited(meA, inviterA);
    await invited(meB, inviterB);
    await db.query("delete from public.profiles where id = any($1)", [[inviterA, meB]]);
    assert.deepEqual([await inviterOf(meA), await inviterOf(meB)], [null, null]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("inviting yourself is refused", async () => {
    const me = await newPlayer(db);
    const err = await failureOf(db, server, RECORD, [me, me]);
    assert.match(err ?? "", /check constraint/);
    assert.equal(await inviterOf(me), null);
  });

  test("an inviter or invited player with no profile, or a missing inviter, is refused", async () => {
    const me = await newPlayer(db);
    for (const [params, refused] of [
      [[me, randomUUID()], /foreign key/],
      [[randomUUID(), me], /foreign key/],
      [[me, null], /not-null/],
    ] as const) {
      assert.match((await failureOf(db, server, RECORD, [...params])) ?? "", refused, JSON.stringify(params));
    }
    assert.deepEqual(
      await selectAs(db, server, "select 1 from public.referrals where $1 in (user_id, referrer_id)", [me]),
      [],
    );
  });
});
