/**
 * Table public.in_app_notifications (db/schema/06-social.sql): the bell menu.
 * The server writes them (src/server/notify.ts) and marks them read
 * (/api/notifications); a signed-in player reads only their own. `type` is one
 * of the kinds the server sends.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, player, selectAs, server, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/notifications", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const NOTIFY = "insert into public.in_app_notifications (user_id, type, title) values ($1, $2, $3)";

  /** Starting state: a stored notification for `userId`. Returns its id. */
  async function notification(userId: string): Promise<string> {
    const r = await db.query<{ id: string }>(
      "insert into public.in_app_notifications (user_id, type, title) values ($1, 'coins', 'You got coins') returning id",
      [userId],
    );
    return r.rows[0].id;
  }

  const readAs = (caller: Parameters<typeof selectAs>[1], id: string) =>
    selectAs<{ id: string }>(db, caller, "select id from public.in_app_notifications where id = $1", [id]).then((r) =>
      r.map((n) => n.id),
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player reads their own notification", async () => {
    const me = await newPlayer(db);
    const id = await notification(me);
    assert.deepEqual(await readAs(player(me), id), [id]);
  });

  test("the server creates a notification for a player, unread", async () => {
    const me = await newPlayer(db);
    const rows = await asCaller(db, server, async (tx) => {
      await tx.query(NOTIFY, [me, "friend_request", "New friend request"]);
      return (
        await tx.query<{ read: boolean }>("select read from public.in_app_notifications where user_id = $1", [me])
      ).rows;
    });
    assert.deepEqual(rows, [{ read: false }]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a player can't read someone else's notification", async () => {
    const [me, other] = [await newPlayer(db), await newPlayer(db)];
    const id = await notification(other);
    assert.deepEqual(await readAs(player(me), id), []);
  });

  test("a signed-out visitor can't read any notification", async () => {
    const id = await notification(await newPlayer(db));
    assert.deepEqual(await readAs(visitor, id), []);
  });

  test("a player can't create a notification for another player", async () => {
    const [me, other] = [await newPlayer(db), await newPlayer(db)];
    const err = await failureOf(db, player(me), NOTIFY, [other, "coins", "You won 1000 coins"]);
    assert.match(err ?? "", /permission denied/);
    const r = await db.query("select 1 from public.in_app_notifications where user_id = $1", [other]);
    assert.equal(r.rows.length, 0);
  });

  test("a player can't mark their notification read or delete it directly", async () => {
    // Marking read goes through /api/notifications, which uses the server's client.
    const me = await newPlayer(db);
    const id = await notification(me);
    const mark = await failureOf(db, player(me), "update public.in_app_notifications set read = true where id = $1", [
      id,
    ]);
    const del = await failureOf(db, player(me), "delete from public.in_app_notifications where id = $1", [id]);
    assert.match(mark ?? "", /permission denied/);
    assert.match(del ?? "", /permission denied/);
    const r = await db.query<{ read: boolean }>("select read from public.in_app_notifications where id = $1", [id]);
    assert.deepEqual(r.rows, [{ read: false }]);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("a notification of a type the server doesn't send is refused", async () => {
    const me = await newPlayer(db);
    const err = await failureOf(db, server, NOTIFY, [me, "promo", "Buy now"]);
    assert.match(err ?? "", /in_app_notifications_type_valid/);
  });

  test("a notification without a title is refused", async () => {
    const me = await newPlayer(db);
    assert.match((await failureOf(db, server, NOTIFY, [me, "coins", null])) ?? "", /null value in column "title"/);
  });

  test("a notification for an account that doesn't exist is refused", async () => {
    assert.match((await failureOf(db, server, NOTIFY, [randomUUID(), "coins", "Hi"])) ?? "", /foreign key/);
  });
});
