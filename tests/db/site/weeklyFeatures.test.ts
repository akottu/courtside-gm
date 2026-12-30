/**
 * Table public.weekly_features (db/schema/09-site.sql): last week's features, saved once a week by the bots job
 * (src/server/weeklyFeatures) for the home page. Everyone reads; only the server writes; one row a week.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, hasTablePrivilege, player, selectAs, server, visitor } from "../../helpers/dbTrust/socialSite";

describe("site/weeklyFeatures", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const SAVE = "insert into public.weekly_features (week, features) values ($1, $2)";
  /** A week key no other test uses (it's the primary key). */
  const week = () => `W-${randomUUID()}`;
  const features = (w: string) => JSON.stringify({ week: w, gms: [], teams: [], games: [], people: {} });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server saves a week's features", async () => {
    const w = week();
    const rows = await asCaller(db, server, async (tx) => {
      await tx.query(SAVE, [w, features(w)]);
      return (await tx.query("select features->>'week' as week from public.weekly_features where week = $1", [w])).rows;
    });
    assert.deepEqual(rows, [{ week: w }]);
  });

  test("a signed-out visitor and a signed-in player can both read a week's features", async () => {
    const w = week();
    await db.query(SAVE, [w, features(w)]);
    const sql = "select features->>'week' as week from public.weekly_features where week = $1";
    assert.deepEqual(await selectAs(db, visitor, sql, [w]), [{ week: w }]);
    assert.deepEqual(await selectAs(db, player(await newPlayer(db)), sql, [w]), [{ week: w }]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a signed-in player can't save, change or delete a week's features", async () => {
    const me = await newPlayer(db);
    const w = week();
    await db.query(SAVE, [w, features(w)]);
    assert.match((await failureOf(db, player(me), SAVE, [week(), features("x")])) ?? "", /permission denied/);
    assert.match(
      (await failureOf(db, player(me), "update public.weekly_features set features = '{}' where week = $1", [w])) ?? "",
      /permission denied/,
    );
    assert.match(
      (await failureOf(db, player(me), "delete from public.weekly_features where week = $1", [w])) ?? "",
      /permission denied/,
    );
    const r = await db.query("select features->>'week' as week from public.weekly_features where week = $1", [w]);
    assert.deepEqual(r.rows, [{ week: w }]);
  });

  test("a signed-out visitor has no write privilege on the features", async () => {
    for (const priv of ["insert", "update", "delete"])
      assert.equal(await hasTablePrivilege(db, "anon", "weekly_features", priv), false, priv);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a second row for the same week is refused, and a week needs its features", async () => {
    const w = week();
    await db.query(SAVE, [w, features(w)]);
    await assert.rejects(db.query(SAVE, [w, features(w)]), /duplicate key/);
    await assert.rejects(db.query(SAVE, [week(), null]), /null value/);
  });
});
