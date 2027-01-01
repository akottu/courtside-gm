/**
 * Tables public.challenges and public.challenge_attempts (db/schema/06-social.sql), "Beat my lineup": anyone reads a
 * challenge and its tries; only the server writes them (/api/challenges), so no browser can create, take, change or
 * delete one. A challenge's tries go with it; a taker's deleted account leaves their try without an account.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, player, selectAs, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("social/challenges", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const CREATE = `insert into public.challenges
  (id, creator_id, creator_name, category, pool, creator_roster, creator_series, creator_team_rating)
  values ($1, $2, 'Creator', 'modern-day', '[]', '[]', '{}', 80)`;
  const TAKE = `insert into public.challenge_attempts (challenge_id, user_id, name, roster, series, team_rating)
  values ($1, $2, 'Taker', '[]', '{}', 82)`;

  /** Starting state: a challenge the server stored, made by `creator` (null: a guest). */
  async function storedChallenge(creator: string | null): Promise<string> {
    const id = randomUUID();
    await db.query(CREATE, [id, creator]);
    return id;
  }

  const attempts = async (id: string) =>
    (
      await db.query<{ user_id: string | null }>(
        "select user_id from public.challenge_attempts where challenge_id = $1",
        [id],
      )
    ).rows;

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a signed-out visitor reads a challenge and every try at it", async () => {
    const id = await storedChallenge(await newPlayer(db));
    await db.query(TAKE, [id, await newPlayer(db)]);
    await db.query(TAKE, [id, null]);
    const c = await selectAs<{ id: string }>(db, visitor, "select id from public.challenges where id = $1", [id]);
    const a = await selectAs<{ name: string }>(
      db,
      visitor,
      "select name from public.challenge_attempts where challenge_id = $1",
      [id],
    );
    assert.deepEqual(
      c.map((r) => r.id),
      [id],
    );
    assert.equal(a.length, 2);
  });

  test("a guest's challenge has no creator account, and many guests can take one", async () => {
    const id = await storedChallenge(null);
    await db.query(TAKE, [id, null]);
    await db.query(TAKE, [id, null]);
    assert.deepEqual(await attempts(id), [{ user_id: null }, { user_id: null }]);
  });

  test("deleting a challenge takes its tries with it", async () => {
    const id = await storedChallenge(null);
    await db.query(TAKE, [id, await newPlayer(db)]);
    await db.query("delete from public.challenges where id = $1", [id]);
    assert.deepEqual(await attempts(id), []);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("no browser can create a challenge, signed in or not", async () => {
    const me = await newPlayer(db);
    for (const who of [player(me), visitor]) {
      const id = randomUUID();
      assert.match((await failureOf(db, who, CREATE, [id, me])) ?? "", /permission denied/);
    }
  });

  test("no browser can take a challenge, change it or delete it: only the server writes", async () => {
    const [creator, me] = [await newPlayer(db), await newPlayer(db)];
    const id = await storedChallenge(creator);
    assert.match((await failureOf(db, player(me), TAKE, [id, me])) ?? "", /permission denied/);
    assert.match((await failureOf(db, visitor, TAKE, [id, null])) ?? "", /permission denied/);
    for (const sql of [
      "update public.challenges set creator_team_rating = 1 where id = $1",
      "delete from public.challenges where id = $1",
    ])
      assert.match((await failureOf(db, player(creator), sql, [id])) ?? "", /permission denied/, sql);
    assert.deepEqual(await attempts(id), []);
  });

  test("a signed-in player's second try at one challenge is refused by the database too", async () => {
    const [creator, me] = [await newPlayer(db), await newPlayer(db)];
    const id = await storedChallenge(creator);
    await db.query(TAKE, [id, me]);
    await assert.rejects(db.query(TAKE, [id, me]), /duplicate key/);
    assert.equal((await attempts(id)).length, 1);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("a try with no name, or a name longer than a GM name can be, is refused", async () => {
    const id = await storedChallenge(null);
    const sql = `insert into public.challenge_attempts (challenge_id, name, roster, series, team_rating)
      values ($1, $2, '[]', '{}', 50)`;
    await assert.rejects(db.query(sql, [id, ""]), /challenge_attempts_name_length/);
    await assert.rejects(db.query(sql, [id, "x".repeat(25)]), /challenge_attempts_name_length/);
  });

  test("a try at a challenge that doesn't exist is refused", async () => {
    await assert.rejects(db.query(TAKE, [randomUUID(), null]), /foreign key/);
  });
});
