/**
 * Function public.decline_friend_request(friendship_id) (db/schema/06-social.sql),
 * as useFriends calls it. Only the player the request was sent to may decline it.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { friendshipById, newFriendship, player, rpc, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/declineFriendRequest", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const decline = (me: string, id: string | null) =>
    rpc<{ status?: string; error?: string }>(db, player(me), "decline_friend_request", id, { keep: true });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the player a request was sent to declines it", async () => {
    const [sender, me] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, sender, me);
    assert.deepEqual(await decline(me, id), { status: "declined" });
    assert.equal((await friendshipById(db, id)).status, "declined");
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("the sender can't decline their own request", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, me, them);
    assert.deepEqual(await decline(me, id), { error: "Not your request" });
    assert.equal((await friendshipById(db, id)).status, "pending");
  });

  test("a player outside the request can't decline it", async () => {
    const [a, b, stranger] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, a, b);
    assert.deepEqual(await decline(stranger, id), { error: "Not your request" });
    assert.equal((await friendshipById(db, id)).status, "pending");
  });

  test("a signed-out visitor can't decline a request", async () => {
    const [sender, me] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, sender, me);
    await assert.rejects(rpc(db, visitor, "decline_friend_request", id), /permission denied/);
    assert.equal((await friendshipById(db, id)).status, "pending");
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("declining a request id that doesn't exist answers Not found", async () => {
    const me = await newPlayer(db);
    assert.deepEqual(await decline(me, randomUUID()), { error: "Not found" });
  });

  test("declining with no request id answers Not found", async () => {
    const me = await newPlayer(db);
    assert.deepEqual(await decline(me, null), { error: "Not found" });
  });
});
