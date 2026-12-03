/**
 * Table public.friendships (db/schema/06-social.sql): one row per pair of
 * players. The two players read it; nobody writes it directly (only the friend
 * functions, which check the caller, tested beside this file). A pair can't be
 * stored twice either way round, and nobody can friend themselves.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import {
  failureOf,
  friendshipById,
  friendshipsBetween,
  hasTablePrivilege,
  newFriendship,
  player,
  selectAs,
  visitor,
} from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/friendships", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const readIds = (caller: ReturnType<typeof player> | typeof visitor, id: string) =>
    selectAs<{ id: string }>(db, caller, "select id from public.friendships where id = $1", [id]).then((rows) =>
      rows.map((r) => r.id),
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("both players in a friendship can read its row", async () => {
    const [a, b] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, a, b, "accepted");
    assert.deepEqual(await readIds(player(a), id), [id]);
    assert.deepEqual(await readIds(player(b), id), [id]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a player outside the friendship can't read it", async () => {
    const [a, b, stranger] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, a, b, "accepted");
    assert.deepEqual(await readIds(player(stranger), id), []);
  });

  test("a signed-out visitor can't read any friendship", async () => {
    const [a, b] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, a, b);
    assert.deepEqual(await readIds(visitor, id), []);
  });

  test("a player can't insert an accepted friendship directly, and nothing is stored", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const err = await failureOf(
      db,
      player(me),
      "insert into public.friendships (requester_id, addressee_id, status) values ($1, $2, 'accepted')",
      [me, them],
    );
    assert.match(err ?? "", /permission denied/);
    assert.deepEqual(await friendshipsBetween(db, me, them), []);
  });

  test("the person who sent a request can't mark it accepted directly", async () => {
    const [me, them] = [await newPlayer(db), await newPlayer(db)];
    const id = await newFriendship(db, me, them);
    const err = await failureOf(db, player(me), "update public.friendships set status = 'accepted' where id = $1", [
      id,
    ]);
    assert.match(err ?? "", /permission denied/);
    assert.equal((await friendshipById(db, id)).status, "pending");
  });

  test("players and visitors have no insert, update or delete privilege on friendships", async () => {
    // Every change goes through the friend functions; a direct grant would bypass their checks.
    for (const role of ["anon", "authenticated"])
      for (const priv of ["insert", "update", "delete"])
        assert.equal(await hasTablePrivilege(db, role, "friendships", priv), false, `${role} ${priv}`);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("a friendship with yourself is refused by the table", async () => {
    const me = await newPlayer(db);
    await assert.rejects(newFriendship(db, me, me), /check constraint/);
    assert.deepEqual(await friendshipsBetween(db, me, me), []);
  });

  test("a second row for the same pair the other way round is refused", async () => {
    const [a, b] = [await newPlayer(db), await newPlayer(db)];
    await newFriendship(db, a, b);
    await assert.rejects(newFriendship(db, b, a), /friendships_pair_idx/);
    assert.equal((await friendshipsBetween(db, a, b)).length, 1);
  });

  test("a status outside pending, accepted and declined is refused", async () => {
    const [a, b] = [await newPlayer(db), await newPlayer(db)];
    await assert.rejects(newFriendship(db, a, b, "blocked" as "pending"), /check constraint/);
  });

  test("a friendship with an account that doesn't exist is refused", async () => {
    const a = await newPlayer(db);
    await assert.rejects(newFriendship(db, a, randomUUID()), /foreign key/);
  });
});
