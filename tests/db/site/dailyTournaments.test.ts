/**
 * Table public.daily_tournaments (db/schema/09-site.sql): the weekly tournament
 * (src/app/api/tournament). Everyone reads; only the server writes. One
 * tournament per week (`date` holds a week like 2026-W48).
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, hasTablePrivilege, player, selectAs, server, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("site/dailyTournaments", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const CREATE =
    "insert into public.daily_tournaments (date, pool_id, pool_name, status) values ($1, 'modern-day', 'Modern Day', $2)";

  /** A week id no other test uses (the column is unique). */
  const week = () => `T-${randomUUID()}`;

  /** Starting state: a stored tournament for a fresh week. Returns the week. */
  async function storedTournament(): Promise<string> {
    const w = week();
    await db.query(CREATE, [w, "open"]);
    return w;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a signed-out visitor and a signed-in player can both read a tournament", async () => {
    const w = await storedTournament();
    const sql = "select date from public.daily_tournaments where date = $1";
    assert.deepEqual(await selectAs(db, visitor, sql, [w]), [{ date: w }]);
    assert.deepEqual(await selectAs(db, player(await newPlayer(db)), sql, [w]), [{ date: w }]);
  });

  test("the server creates the week's tournament, open with no entries", async () => {
    const w = week();
    const rows = await asCaller(db, server, async (tx) => {
      await tx.query(CREATE, [w, "open"]);
      return (await tx.query("select status, entries from public.daily_tournaments where date = $1", [w])).rows;
    });
    assert.deepEqual(rows, [{ status: "open", entries: [] }]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a signed-in player can't create, change or delete a tournament", async () => {
    const me = await newPlayer(db);
    const w = await storedTournament();
    assert.match((await failureOf(db, player(me), CREATE, [week(), "open"])) ?? "", /permission denied/);
    const err = await failureOf(
      db,
      player(me),
      "update public.daily_tournaments set winner_name = 'Me', status = 'resolved' where date = $1",
      [w],
    );
    assert.match(err ?? "", /permission denied/);
    assert.match(
      (await failureOf(db, player(me), "delete from public.daily_tournaments where date = $1", [w])) ?? "",
      /permission denied/,
    );
    const r = await db.query("select status, winner_name from public.daily_tournaments where date = $1", [w]);
    assert.deepEqual(r.rows, [{ status: "open", winner_name: null }]);
  });

  test("a signed-out visitor has no write privilege on tournaments", async () => {
    for (const priv of ["insert", "update", "delete"])
      assert.equal(await hasTablePrivilege(db, "anon", "daily_tournaments", priv), false, priv);
  });

  test("a second tournament for the same week is refused", async () => {
    const w = await storedTournament();
    assert.match((await failureOf(db, server, CREATE, [w, "open"])) ?? "", /unique/);
  });

  test(
    "the server can record a CPU as the tournament's winner",
    { todo: "violations.md: Tournament CPU winners can't be saved" },
    async () => {
      const w = await storedTournament();
      const err = await failureOf(
        db,
        server,
        "update public.daily_tournaments set winner_id = 'cpu-3', winner_name = 'CPU', status = 'resolved' where date = $1",
        [w],
      );
      assert.equal(err, null);
    },
  );

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("a status other than open, full or resolved is refused", async () => {
    assert.match((await failureOf(db, server, CREATE, [week(), "closed"])) ?? "", /check constraint/);
  });

  test("a tournament without a pool is refused", async () => {
    const err = await failureOf(
      db,
      server,
      "insert into public.daily_tournaments (date, pool_name) values ($1, 'Modern Day')",
      [week()],
    );
    assert.match(err ?? "", /null value in column "pool_id"/);
  });
});
