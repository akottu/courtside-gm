/**
 * The PGlite stand-ins behave like Supabase on the points our security relies
 * on. If one of these fails, database tests can pass for code that is open
 * (or broken) on the real Supabase.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, supabaseShell } from "../../helpers/db";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("supabase/standIns", () => {
  // One database for the file; each test makes its own uniquely named table, so tests never share state.
  let db: PGlite;
  before(async () => {
    db = await supabaseShell();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());
  const tableName = () => `t_${randomUUID().replace(/-/g, "")}`;

  test("a table created without a revoke is readable by signed-out visitors, as on Supabase", async () => {
    // Starting state: a table made the way a careless schema script would, with a row in it.
    const t = tableName();
    await db.exec(`create table public.${t} (id int); insert into public.${t} values (1);`);
    // Action: a signed-out visitor reads it.
    const rows = await asCaller(db, { as: "visitor" }, (tx) => tx.query(`select id from public.${t}`));
    // Ending state: they see the row (Supabase's default grants), so a missing revoke is visible in tests.
    assert.equal(rows.rows.length, 1);
  });

  test("a table whose script revokes the default grants is closed to visitors and players", async () => {
    const t = tableName();
    await db.exec(`create table public.${t} (id int); insert into public.${t} values (1);
                 revoke all on public.${t} from anon, authenticated;`);
    for (const caller of [{ as: "visitor" } as const, { as: "player", userId: randomUUID() } as const]) {
      await assert.rejects(
        asCaller(db, caller, (tx) => tx.query(`select id from public.${t}`)),
        /permission denied/,
        caller.as,
      );
    }
  });

  test("the server's role reads past row-level security; a signed-in player doesn't", async () => {
    // Starting state: row-level security on, no policies, one row.
    const t = tableName();
    await db.exec(`create table public.${t} (id int); insert into public.${t} values (1);
                 alter table public.${t} enable row level security;`);
    // Action and ending state: the server (service_role, BYPASSRLS) sees it; a player sees nothing.
    const server = await asCaller(db, { as: "server" }, (tx) => tx.query(`select id from public.${t}`));
    const player = await asCaller(db, { as: "player", userId: randomUUID() }, (tx) =>
      tx.query(`select id from public.${t}`),
    );
    assert.equal(server.rows.length, 1);
    assert.equal(player.rows.length, 0);
  });

  test("auth.uid() is the signed-in player's id, and null for a visitor or the server", async () => {
    const id = randomUUID();
    const uid = (tx: Parameters<Parameters<typeof asCaller>[2]>[0]) =>
      tx.query<{ uid: string | null }>("select auth.uid() as uid").then((r) => r.rows[0].uid);
    assert.equal(await asCaller(db, { as: "player", userId: id }, uid), id);
    assert.equal(await asCaller(db, { as: "visitor" }, uid), null);
    assert.equal(await asCaller(db, { as: "server" }, uid), null);
  });

  test("auth.uid() also reads the older single-claim setting, as Supabase's does", async () => {
    const id = randomUUID();
    const uid = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [id]); // local to this transaction
      return (await tx.query<{ uid: string }>("select auth.uid() as uid")).rows[0].uid;
    });
    assert.equal(uid, id);
  });

  test("what a caller does inside asCaller is rolled back afterwards", async () => {
    const t = tableName();
    await db.exec(`create table public.${t} (id int);`);
    await asCaller(db, { as: "server" }, (tx) => tx.query(`insert into public.${t} values (1)`));
    const left = await db.query(`select * from public.${t}`);
    assert.equal(left.rows.length, 0);
  });
});
