/**
 * Table public.one_time_updates (db/schema/00-setup.sql): ids of one-time data
 * updates already done, so none runs twice. Server (or SQL Editor) only.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, hasTablePrivilege, player, server, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("setup/oneTimeUpdates", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const RECORD = "insert into public.one_time_updates (id) values ($1)";

  async function recorded(id: string): Promise<number> {
    const r = await db.query("select 1 from public.one_time_updates where id = $1", [id]);
    return r.rows.length;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server records a finished update with the time it was done", async () => {
    const id = `update-${randomUUID()}`;
    const rows = await asCaller(db, server, async (tx) => {
      await tx.query(RECORD, [id]);
      return (
        await tx.query<{ stamped: boolean }>(
          "select done_at is not null as stamped from public.one_time_updates where id = $1",
          [id],
        )
      ).rows;
    });
    assert.deepEqual(rows, [{ stamped: true }]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("an update already recorded can't be recorded again", async () => {
    const id = `update-${randomUUID()}`;
    await db.query(RECORD, [id]);
    assert.match((await failureOf(db, server, RECORD, [id])) ?? "", /one_time_updates_pkey/);
    assert.equal(await recorded(id), 1);
  });

  test("signed-out visitors and signed-in players can't read or record updates", async () => {
    const id = `update-${randomUUID()}`;
    for (const [caller, role] of [
      [visitor, "anon"],
      [player(await newPlayer(db)), "authenticated"],
    ] as const) {
      assert.match((await failureOf(db, caller, RECORD, [id])) ?? "", /permission denied/, role);
      assert.match(
        (await failureOf(db, caller, "select 1 from public.one_time_updates")) ?? "",
        /permission denied/,
        role,
      );
      for (const priv of ["select", "insert", "update", "delete"])
        assert.equal(await hasTablePrivilege(db, role, "one_time_updates", priv), false, `${role} ${priv}`);
    }
    assert.equal(await recorded(id), 0);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("an update without an id is refused", async () => {
    assert.match((await failureOf(db, server, RECORD, [null])) ?? "", /null value in column "id"/);
  });
});
