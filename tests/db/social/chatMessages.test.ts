/**
 * Table public.chat_messages (db/schema/06-social.sql): chat inside one
 * head-to-head match or one group, as src/hooks/useChat.ts reads and sends it.
 * Everyone reads (db/DESIGN.md); a signed-in player sends as themselves; a
 * message has 1-500 characters and exactly one parent.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, newGroup, newMatch, player, selectAs, server, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/chatMessages", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const SEND_TO_MATCH =
    "insert into public.chat_messages (match_id, user_id, display_name, body) values ($1, $2, 'GM', $3)";

  /** The bodies stored in a match's chat. */
  async function matchChat(matchId: string): Promise<string[]> {
    const r = await db.query<{ body: string }>("select body from public.chat_messages where match_id = $1", [matchId]);
    return r.rows.map((m) => m.body);
  }

  /** The action (rolled back): `userId` sends `body` to a match. Returns the error, or null. */
  async function sendToMatch(userId: string, matchId: string, body: string): Promise<string | null> {
    return failureOf(db, player(userId), SEND_TO_MATCH, [matchId, userId, body]);
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player in a match sends a message to its chat", async () => {
    const [host, guest] = [await newPlayer(db), await newPlayer(db)];
    const match = await newMatch(db, host, guest);
    const stored = await asCaller(db, player(guest), async (tx) => {
      await tx.query(SEND_TO_MATCH, [match, guest, "good game"]);
      return (
        await tx.query<{ user_id: string }>("select user_id from public.chat_messages where match_id = $1", [match])
      ).rows;
    });
    assert.deepEqual(stored, [{ user_id: guest }]);
  });

  test("a group member sends a message to the group's chat", async () => {
    const host = await newPlayer(db);
    const group = await newGroup(db, host);
    const err = await failureOf(
      db,
      player(host),
      "insert into public.chat_messages (group_id, user_id, display_name, body) values ($1, $2, 'GM', 'hi all')",
      [group, host],
    );
    assert.equal(err, null);
  });

  test("a signed-out visitor can read a match's chat", async () => {
    const host = await newPlayer(db);
    const match = await newMatch(db, host);
    await db.query(SEND_TO_MATCH, [match, host, "anyone there?"]);
    const rows = await selectAs<{ body: string }>(
      db,
      visitor,
      "select body from public.chat_messages where match_id = $1",
      [match],
    );
    assert.deepEqual(rows, [{ body: "anyone there?" }]);
  });

  test("a 500-character message is accepted", async () => {
    const host = await newPlayer(db);
    const match = await newMatch(db, host);
    assert.equal(await sendToMatch(host, match, "x".repeat(500)), null);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a player can't send a message as someone else", async () => {
    const [host, guest] = [await newPlayer(db), await newPlayer(db)];
    const match = await newMatch(db, host, guest);
    const err = await failureOf(db, player(guest), SEND_TO_MATCH, [match, host, "I resign"]);
    assert.match(err ?? "", /row-level security/);
    assert.deepEqual(await matchChat(match), []);
  });

  test("a signed-out visitor can't send a message", async () => {
    const host = await newPlayer(db);
    const match = await newMatch(db, host);
    assert.match((await failureOf(db, visitor, SEND_TO_MATCH, [match, host, "hi"])) ?? "", /permission denied/);
  });

  test("a player can't edit or delete a chat message, even their own", async () => {
    const host = await newPlayer(db);
    const match = await newMatch(db, host);
    await db.query(SEND_TO_MATCH, [match, host, "original"]);
    const edit = await failureOf(
      db,
      player(host),
      "update public.chat_messages set body = 'edited' where match_id = $1",
      [match],
    );
    const del = await failureOf(db, player(host), "delete from public.chat_messages where match_id = $1", [match]);
    assert.match(edit ?? "", /permission denied/);
    assert.match(del ?? "", /permission denied/);
    assert.deepEqual(await matchChat(match), ["original"]);
  });

  // The name comes from the trigger function chat_name_from_profile().
  test("a message sent under someone else's name is stored under the sender's own GM name", async () => {
    const [host, guest] = [await newPlayer(db), await newPlayer(db)];
    await db.query("update public.profiles set display_name = 'Real Guest' where id = $1", [guest]);
    const match = await newMatch(db, host, guest);
    const stored = await asCaller(db, player(guest), async (tx) => {
      await tx.query(
        "insert into public.chat_messages (match_id, user_id, display_name, body) values ($1, $2, 'The Host', 'gg')",
        [match, guest],
      );
      return (
        await tx.query<{ display_name: string }>("select display_name from public.chat_messages where match_id = $1", [
          match,
        ])
      ).rows;
    });
    assert.deepEqual(stored, [{ display_name: "Real Guest" }]);
  });

  test("a player who isn't in a match can't post in its chat", async () => {
    const [host, guest, outsider] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    const match = await newMatch(db, host, guest);
    assert.match((await sendToMatch(outsider, match, "spam")) ?? "", /row-level security/);
  });

  test("a player who isn't in a group (nor its host) can't post in its chat", async () => {
    const [host, outsider] = [await newPlayer(db), await newPlayer(db)];
    const group = await newGroup(db, host);
    const err = await failureOf(
      db,
      player(outsider),
      "insert into public.chat_messages (group_id, user_id, display_name, body) values ($1, $2, 'GM', 'spam')",
      [group, outsider],
    );
    assert.match(err ?? "", /row-level security/);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("an empty message is refused", async () => {
    const host = await newPlayer(db);
    const match = await newMatch(db, host);
    assert.match((await sendToMatch(host, match, "")) ?? "", /check constraint/);
  });

  test("a 501-character message is refused", async () => {
    const host = await newPlayer(db);
    const match = await newMatch(db, host);
    assert.match((await sendToMatch(host, match, "x".repeat(501))) ?? "", /check constraint/);
  });

  // The next three check the table's own rules, so they write as the server (which skips row-level
  // security): whatever the send policy becomes, these rows must still be impossible.

  test("a message for both a match and a group is refused", async () => {
    const host = await newPlayer(db);
    const [match, group] = [await newMatch(db, host), await newGroup(db, host)];
    const err = await failureOf(
      db,
      server,
      "insert into public.chat_messages (match_id, group_id, user_id, display_name, body) values ($1, $2, $3, 'GM', 'hi')",
      [match, group, host],
    );
    assert.match(err ?? "", /chat_one_parent/);
  });

  test("a message with neither a match nor a group is refused", async () => {
    const host = await newPlayer(db);
    const err = await failureOf(
      db,
      server,
      "insert into public.chat_messages (user_id, display_name, body) values ($1, 'GM', 'hi')",
      [host],
    );
    assert.match(err ?? "", /chat_one_parent/);
  });

  test("a message to a match that doesn't exist is refused", async () => {
    const host = await newPlayer(db);
    const err = await failureOf(db, server, SEND_TO_MATCH, [randomUUID(), host, "hi"]);
    assert.match(err ?? "", /foreign key/);
  });
});
