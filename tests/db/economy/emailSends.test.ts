/**
 * Action: an email send is logged in public.email_sends (the leaderboard
 * alert cron, src/app/api/leaderboard-alert/route.ts, inserts with the
 * server's client and skips the email when the insert is refused).
 *
 * db/schema/07-economy.sql: server only (RLS on, no policies, grants revoked).
 * The primary key (user_id, kind, day) allows one email of each kind per
 * player per Eastern day.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb, type Caller } from "../../helpers/db";
import { errorCodeOf, PERMISSION_DENIED, privilegeByRole } from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("economy/emailSends", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const INSERT = "insert into public.email_sends (user_id, kind, day) values ($1, $2, $3)";

  /** The action: log a send as `caller`. */
  function logSend(caller: Caller, userId: string, kind: string | null, day: string | null) {
    return asCaller(db, caller, (tx) => tx.query(INSERT, [userId, kind, day]));
  }

  async function sendsOf(userId: string) {
    const r = await db.query<{ kind: string; day: string }>(
      "select kind, day from public.email_sends where user_id = $1 order by day, kind",
      [userId],
    );
    return r.rows;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server logs a send and reads it back", async () => {
    const id = await newPlayer(db);
    const rows = await asCaller(db, { as: "server" }, async (tx) => {
      await tx.query(INSERT, [id, "leaderboard_alert", "2026-11-25"]);
      return (await tx.query("select kind, day from public.email_sends where user_id = $1", [id])).rows;
    });
    assert.deepEqual(rows, [{ kind: "leaderboard_alert", day: "2026-11-25" }]);
  });

  test("the same kind of email can be logged again on the next day, and another kind the same day", async () => {
    const id = await newPlayer(db);
    await db.query(INSERT, [id, "leaderboard_alert", "2026-11-25"]);
    await db.query(INSERT, [id, "leaderboard_alert", "2026-11-26"]);
    await db.query(INSERT, [id, "streak_reminder", "2026-11-25"]);
    assert.deepEqual(await sendsOf(id), [
      { kind: "leaderboard_alert", day: "2026-11-25" },
      { kind: "streak_reminder", day: "2026-11-25" },
      { kind: "leaderboard_alert", day: "2026-11-26" },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a second email of the same kind to the same player on the same day is refused", async () => {
    const id = await newPlayer(db);
    await db.query(INSERT, [id, "leaderboard_alert", "2026-11-25"]);
    const code = await errorCodeOf(logSend({ as: "server" }, id, "leaderboard_alert", "2026-11-25"));
    assert.equal(code, "23505");
    assert.deepEqual(await sendsOf(id), [{ kind: "leaderboard_alert", day: "2026-11-25" }]);
  });

  test("visitors and players hold no privilege on email_sends; the server holds them all", async () => {
    const result: Record<string, Record<string, boolean>> = {};
    for (const privilege of ["select", "insert", "update", "delete"]) {
      result[privilege] = await privilegeByRole(db, "table", "public.email_sends", privilege);
    }
    const none = { anon: false, authenticated: false, service_role: true };
    assert.deepEqual(result, { select: none, insert: none, update: none, delete: none });
  });

  test("a signed-in player can't read the send log or mark an email as sent", async () => {
    const id = await newPlayer(db);
    await db.query(INSERT, [id, "leaderboard_alert", "2026-11-25"]);
    await assert.rejects(
      asCaller(db, { as: "player", userId: id }, (tx) =>
        tx.query("select * from public.email_sends where user_id = $1", [id]),
      ),
      PERMISSION_DENIED,
    );
    await assert.rejects(logSend({ as: "player", userId: id }, id, "streak_reminder", "2026-11-25"), PERMISSION_DENIED);
  });

  test("a signed-out visitor can't read the send log or mark an email as sent", async () => {
    const id = await newPlayer(db);
    await assert.rejects(
      asCaller(db, { as: "visitor" }, (tx) => tx.query("select * from public.email_sends")),
      PERMISSION_DENIED,
    );
    await assert.rejects(logSend({ as: "visitor" }, id, "leaderboard_alert", "2026-11-25"), PERMISSION_DENIED);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a send with no kind or no day is refused", async () => {
    const id = await newPlayer(db);
    const codes = [
      await errorCodeOf(logSend({ as: "server" }, id, null, "2026-11-25")),
      await errorCodeOf(logSend({ as: "server" }, id, "leaderboard_alert", null)),
    ];
    assert.deepEqual(codes, ["23502", "23502"]);
  });

  test("a send for an account with no profile is refused", async () => {
    const code = await errorCodeOf(logSend({ as: "server" }, randomUUID(), "leaderboard_alert", "2026-11-25"));
    assert.equal(code, "23503");
  });
});
