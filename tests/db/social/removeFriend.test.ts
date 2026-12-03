/**
 * Function public.remove_friend(friendship_id) (db/schema/06-social.sql), as
 * useFriends calls it: either player in a friendship (or request) may delete it;
 * nobody else may.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { friendshipById, newFriendship, player, rpc, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/removeFriend", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const remove = (me: string, id: string | null) =>
    rpc<{ status?: string; error?: string }>(db, player(me), "remove_friend", id, { keep: true });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the player who sent the request removes the friendship and its row is gone", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, me, them, "accepted");
    assert.deepEqual(await remove(me, id), { status: "removed" });
    assert.equal(await friendshipById(db, id), undefined);
  });

  test("the player who received the request removes the friendship and its row is gone", async () => {
    const [them, me] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, them, me, "accepted");
    assert.deepEqual(await remove(me, id), { status: "removed" });
    assert.equal(await friendshipById(db, id), undefined);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a player outside the friendship can't remove it", async () => {
    const [a, b, stranger] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, a, b, "accepted");
    assert.deepEqual(await remove(stranger, id), { error: "Not your friendship" });
    assert.equal((await friendshipById(db, id)).status, "accepted");
  });

  test("a signed-out visitor can't remove a friendship", async () => {
    const [a, b] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, a, b, "accepted");
    await assert.rejects(rpc(db, visitor, "remove_friend", id), /permission denied/);
    assert.equal((await friendshipById(db, id)).status, "accepted");
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("removing a friendship id that doesn't exist answers Not found", async () => {
    const me = await newPlayer(db);
    assert.deepEqual(await remove(me, randomUUID()), { error: "Not found" });
  });

  test("removing with no friendship id answers Not found", async () => {
    const me = await newPlayer(db);
    assert.deepEqual(await remove(me, null), { error: "Not found" });
  });
});
