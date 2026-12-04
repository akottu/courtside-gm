/**
 * Table public.global_chat (db/schema/06-social.sql): the site-wide chat, as
 * src/components/social/GlobalChat.tsx reads and sends it. Everyone reads; a
 * signed-in player sends as themselves; a message has 1-500 characters.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, player, selectAs, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/globalChat", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const SEND = "insert into public.global_chat (user_id, user_name, message) values ($1, 'GM', $2)";

  async function messagesBy(userId: string): Promise<string[]> {
    const r = await db.query<{ message: string }>("select message from public.global_chat where user_id = $1", [
      userId,
    ]);
    return r.rows.map((m) => m.message);
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a signed-in player sends a message as themselves", async () => {
    const me = await newPlayer(db);
    const stored = await asCaller(db, player(me), async (tx) => {
      await tx.query(SEND, [me, "hello court"]);
      return (await tx.query<{ message: string }>("select message from public.global_chat where user_id = $1", [me]))
        .rows;
    });
    assert.deepEqual(stored, [{ message: "hello court" }]);
  });

  test("a signed-out visitor can read the chat", async () => {
    const me = await newPlayer(db);
    await db.query(SEND, [me, "visible to all"]);
    const rows = await selectAs<{ message: string }>(
      db,
      visitor,
      "select message from public.global_chat where user_id = $1",
      [me],
    );
    assert.deepEqual(rows, [{ message: "visible to all" }]);
  });

  test("a 500-character message is accepted", async () => {
    const me = await newPlayer(db);
    assert.equal(await failureOf(db, player(me), SEND, [me, "x".repeat(500)]), null);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  // The name comes from the trigger function chat_name_from_profile().
  test("a message sent under someone else's name is stored under the sender's own GM name", async () => {
    const me = await newPlayer(db);
    await db.query("update public.profiles set display_name = 'Real Me' where id = $1", [me]);
    const stored = await asCaller(db, player(me), async (tx) => {
      await tx.query("insert into public.global_chat (user_id, user_name, message) values ($1, 'The Admin', 'hi')", [
        me,
      ]);
      return (
        await tx.query<{ user_name: string }>("select user_name from public.global_chat where user_id = $1", [me])
      ).rows;
    });
    assert.deepEqual(stored, [{ user_name: "Real Me" }]);
  });

  test("a player can't send a message as someone else", async () => {
    const [me, victim] = [await newPlayer(db), await newPlayer(db)];
    assert.match((await failureOf(db, player(me), SEND, [victim, "fake"])) ?? "", /row-level security/);
    assert.deepEqual(await messagesBy(victim), []);
  });

  test("a signed-out visitor can't send a message", async () => {
    const someone = await newPlayer(db);
    assert.match((await failureOf(db, visitor, SEND, [someone, "hi"])) ?? "", /permission denied/);
  });

  test("a player can't edit or delete a message, even their own", async () => {
    const me = await newPlayer(db);
    await db.query(SEND, [me, "original"]);
    const edit = await failureOf(db, player(me), "update public.global_chat set message = 'x' where user_id = $1", [
      me,
    ]);
    const del = await failureOf(db, player(me), "delete from public.global_chat where user_id = $1", [me]);
    assert.match(edit ?? "", /permission denied/);
    assert.match(del ?? "", /permission denied/);
    assert.deepEqual(await messagesBy(me), ["original"]);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("an empty message is refused", async () => {
    const me = await newPlayer(db);
    assert.match((await failureOf(db, player(me), SEND, [me, ""])) ?? "", /check constraint/);
  });

  test("a 501-character message is refused", async () => {
    const me = await newPlayer(db);
    assert.match((await failureOf(db, player(me), SEND, [me, "x".repeat(501)])) ?? "", /check constraint/);
  });

  test("a message from an account that doesn't exist is refused", async () => {
    const ghost = randomUUID();
    assert.match((await failureOf(db, player(ghost), SEND, [ghost, "boo"])) ?? "", /foreign key/);
  });
});
