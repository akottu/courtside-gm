/**
 * Function public.send_friend_request(target_id) (db/schema/06-social.sql), as
 * useFriends calls it: supabase.rpc("send_friend_request", { target_id }). The
 * caller is always auth.uid(); a request they already received is accepted; a
 * declined one can be sent again.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { friendshipsBetween, newFriendship, player, rpc, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/sendFriendRequest", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  type Result = { status?: string; id?: string; error?: string };
  const send = (me: string, target: string | null) =>
    rpc<Result>(db, player(me), "send_friend_request", target, { keep: true });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("sending a request stores one pending request from the caller to the target", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const res = await send(me, them);
    const rows = await friendshipsBetween(db, me, them);
    assert.deepEqual(
      rows.map((r) => ({ requester_id: r.requester_id, addressee_id: r.addressee_id, status: r.status })),
      [{ requester_id: me, addressee_id: them, status: "pending" }],
    );
    assert.deepEqual(res, { status: "pending", id: rows[0].id });
  });

  test("sending a request to someone who already asked you accepts their request", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, them, me);
    const res = await send(me, them);
    assert.deepEqual(res, { status: "accepted", id });
    assert.deepEqual(
      (await friendshipsBetween(db, me, them)).map((r) => [r.id, r.status]),
      [[id, "accepted"]],
    );
  });

  test("a declined request can be sent again, now from the new sender", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, them, me, "declined");
    const res = await send(me, them);
    assert.deepEqual(res, { status: "pending", id });
    const [row] = await friendshipsBetween(db, me, them);
    assert.deepEqual([row.requester_id, row.addressee_id, row.status], [me, them, "pending"]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("sending the same request twice keeps one pending request", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, me, them);
    assert.deepEqual(await send(me, them), { status: "pending", id });
    assert.deepEqual(
      (await friendshipsBetween(db, me, them)).map((r) => [r.requester_id, r.status]),
      [[me, "pending"]],
    );
  });

  test("sending a request to a friend changes nothing", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, me, them, "accepted");
    assert.deepEqual(await send(me, them), { status: "accepted", id });
    assert.deepEqual(
      (await friendshipsBetween(db, me, them)).map((r) => r.status),
      ["accepted"],
    );
  });

  test("a signed-out visitor can't send a friend request", async () => {
    const them = await newPlayer(db);
    await assert.rejects(rpc(db, visitor, "send_friend_request", them), /permission denied/);
    const r = await db.query("select 1 from public.friendships where addressee_id = $1", [them]);
    assert.equal(r.rows.length, 0);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("a request to yourself is refused and nothing is stored", async () => {
    const me = await newPlayer(db);
    assert.deepEqual(await send(me, me), { error: "Cannot friend yourself" });
    assert.deepEqual(await friendshipsBetween(db, me, me), []);
  });

  test("a request to an account that doesn't exist fails and nothing is stored", async () => {
    const me = await newPlayer(db);
    const ghost = randomUUID();
    await assert.rejects(send(me, ghost), /foreign key/);
    assert.deepEqual(await friendshipsBetween(db, me, ghost), []);
  });

  test("a request with no target fails and nothing is stored", async () => {
    const me = await newPlayer(db);
    await assert.rejects(send(me, null), /null value/);
    const r = await db.query("select 1 from public.friendships where requester_id = $1", [me]);
    assert.equal(r.rows.length, 0);
  });
});
