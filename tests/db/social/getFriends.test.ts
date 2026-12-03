/**
 * Function public.get_friends(for_user) (db/schema/06-social.sql), as useFriends
 * calls it: supabase.rpc("get_friends") with no argument. It lists the signed-in
 * player's friendships and requests, each with the other player's name.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { newFriendship, player, rpc, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/getFriends", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  type Entry = { friendship_id: string; status: string; friend_id: string; display_name: string };
  const friendsOf = async (me: string, forUser: string | null = null) =>
    // No default for a null result: the function promises an empty list, not null.
    (await rpc<Entry[]>(db, player(me), "get_friends", forUser)).map((e) => ({
      friendship_id: e.friendship_id,
      status: e.status,
      friend_id: e.friend_id,
      display_name: e.display_name,
    }));
  const byId = (a: { friendship_id: string }, b: { friendship_id: string }) =>
    a.friendship_id.localeCompare(b.friendship_id);

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player's list has their friendships and requests both ways, each naming the other player", async () => {
    const me = await newPlayer(db, "Me Myself");
    const [friend, asker] = [await newPlayer(db, "Larry Bird"), await newPlayer(db, "Magic Johnson")];
    const f1 = await newFriendship(db, me, friend, "accepted");
    const f2 = await newFriendship(db, asker, me, "pending");
    assert.deepEqual(
      (await friendsOf(me)).sort(byId),
      [
        { friendship_id: f1, status: "accepted", friend_id: friend, display_name: "Larry B." },
        { friendship_id: f2, status: "pending", friend_id: asker, display_name: "Magic J." },
      ].sort(byId),
    );
  });

  test("a player with no friends gets an empty list", async () => {
    const me = await newPlayer(db);
    assert.deepEqual(await friendsOf(me), []);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a player's list leaves out friendships between other players", async () => {
    const [me, a, b] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    await newFriendship(db, a, b, "accepted");
    assert.deepEqual(await friendsOf(me), []);
  });

  test("a signed-out visitor can't list anyone's friends", async () => {
    await assert.rejects(rpc(db, visitor, "get_friends", null), /permission denied/);
  });

  test(
    "passing another player's id doesn't reveal that player's friends",
    { todo: "violations.md: Low-risk database items deferred from Phase 0 (get_friends(for_user))" },
    async () => {
      const [me, other, theirFriend] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
      await newFriendship(db, other, theirFriend, "accepted");
      assert.deepEqual(await friendsOf(me, other), []);
    },
  );

  // Invalid input: n/a. The only argument is for_user, which the app never passes (see the todo above).
});
