/**
 * Action: someone reads or adds to public.admins, the list of accounts that may
 * open /admin (requireAdmin in src/server/apiServer.ts reads it with the
 * server's client).
 *
 * db/schema/01-profiles.sql: server only (RLS on, no policies, grants revoked
 * from anon and authenticated). Rows are added in the SQL Editor
 * (db/seed/admins.sql).
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { errorCodeOf, PERMISSION_DENIED, privilegeByRole } from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("profiles/admins", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** Starting state: a player who is an admin. */
  async function anAdmin(): Promise<string> {
    const id = await newPlayer(db);
    await db.query("insert into public.admins (user_id) values ($1)", [id]);
    return id;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads the admin list and finds an admin", async () => {
    const admin = await anAdmin();
    const rows = await asCaller(db, { as: "server" }, (tx) =>
      tx.query("select user_id from public.admins where user_id = $1", [admin]),
    );
    assert.deepEqual(rows.rows, [{ user_id: admin }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("visitors and players hold no privilege on admins; the server holds them all", async () => {
    const result: Record<string, Record<string, boolean>> = {};
    for (const privilege of ["select", "insert", "update", "delete"]) {
      result[privilege] = await privilegeByRole(db, "table", "public.admins", privilege);
    }
    const none = { anon: false, authenticated: false, service_role: true };
    assert.deepEqual(result, { select: none, insert: none, update: none, delete: none });
  });

  test("a signed-in player can't read the admin list", async () => {
    await anAdmin();
    const me = await newPlayer(db);
    await assert.rejects(
      asCaller(db, { as: "player", userId: me }, (tx) => tx.query("select user_id from public.admins")),
      PERMISSION_DENIED,
    );
  });

  test("a signed-out visitor can't read the admin list", async () => {
    await anAdmin();
    await assert.rejects(
      asCaller(db, { as: "visitor" }, (tx) => tx.query("select user_id from public.admins")),
      PERMISSION_DENIED,
    );
  });

  test("a signed-in player can't make themselves an admin", async () => {
    const me = await newPlayer(db);
    await assert.rejects(
      asCaller(db, { as: "player", userId: me }, (tx) =>
        tx.query("insert into public.admins (user_id) values ($1)", [me]),
      ),
      PERMISSION_DENIED,
    );
    const rows = await db.query("select 1 from public.admins where user_id = $1", [me]);
    assert.equal(rows.rows.length, 0);
  });

  test("deleting an admin's account removes them from the admin list", async () => {
    const admin = await anAdmin();
    await db.query("delete from auth.users where id = $1", [admin]);
    const rows = await db.query("select 1 from public.admins where user_id = $1", [admin]);
    assert.equal(rows.rows.length, 0);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an admin row for an account that doesn't exist is refused", async () => {
    const code = await errorCodeOf(
      asCaller(db, { as: "server" }, (tx) =>
        tx.query("insert into public.admins (user_id) values ($1)", [randomUUID()]),
      ),
    );
    assert.equal(code, "23503");
  });

  test("the same account can't be listed as an admin twice", async () => {
    const admin = await anAdmin();
    const code = await errorCodeOf(
      asCaller(db, { as: "server" }, (tx) => tx.query("insert into public.admins (user_id) values ($1)", [admin])),
    );
    assert.equal(code, "23505");
  });
});
