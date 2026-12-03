/**
 * Table public.challenges (db/schema/06-social.sql), "Beat my lineup", as
 * src/data/lineupChallenges.ts uses it: anyone reads a challenge; a signed-in
 * player creates their own; another signed-in player claims an unclaimed one
 * by filling in only the challenger's columns, as themselves.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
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
  const CLAIM = `update public.challenges set challenger_id = $2, challenger_name = 'Challenger',
  challenger_roster = '[]', challenger_series = '{}', challenger_team_rating = 82, completed_at = now()
  where id = $1`;

  /** Starting state: a stored, unclaimed challenge made by `creator`. */
  async function storedChallenge(creator: string): Promise<string> {
    const id = randomUUID();
    await db.query(CREATE, [id, creator]);
    return id;
  }

  async function challenge(id: string) {
    const r = await db.query<{ creator_id: string; challenger_id: string | null; creator_team_rating: string }>(
      "select creator_id, challenger_id, creator_team_rating from public.challenges where id = $1",
      [id],
    );
    return r.rows[0];
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a signed-out visitor can read a challenge", async () => {
    const id = await storedChallenge(await newPlayer(db));
    const rows = await selectAs<{ id: string }>(db, visitor, "select id from public.challenges where id = $1", [id]);
    assert.deepEqual(
      rows.map((r) => r.id),
      [id],
    );
  });

  test("a signed-in player creates a challenge of their own", async () => {
    const me = await newPlayer(db);
    const id = randomUUID();
    const stored = await asCaller(db, player(me), async (tx) => {
      await tx.query(CREATE, [id, me]);
      return (await tx.query<{ creator_id: string }>("select creator_id from public.challenges where id = $1", [id]))
        .rows;
    });
    assert.deepEqual(stored, [{ creator_id: me }]);
  });

  test("another player claims an unclaimed challenge as themselves", async () => {
    const [creator, me] = [await newPlayer(db), await newPlayer(db)];
    const id = await storedChallenge(creator);
    const r = await asCaller(db, player(me), (tx) => tx.query(CLAIM, [id, me]));
    assert.equal(r.affectedRows, 1);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a player can't create a challenge in someone else's name", async () => {
    const [me, victim] = [await newPlayer(db), await newPlayer(db)];
    const id = randomUUID();
    assert.match((await failureOf(db, player(me), CREATE, [id, victim])) ?? "", /row-level security/);
    assert.equal(await challenge(id), undefined);
  });

  test("a signed-out visitor can't create a challenge", async () => {
    const someone = await newPlayer(db);
    const id = randomUUID();
    assert.match((await failureOf(db, visitor, CREATE, [id, someone])) ?? "", /permission denied/);
    assert.equal(await challenge(id), undefined);
  });

  test("the creator can't claim their own challenge", async () => {
    const me = await newPlayer(db);
    const id = await storedChallenge(me);
    const r = await asCaller(db, player(me), (tx) => tx.query(CLAIM, [id, me]));
    assert.equal(r.affectedRows, 0);
  });

  test("a challenge someone already claimed can't be claimed again", async () => {
    const [creator, first, second] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    const id = await storedChallenge(creator);
    await db.query("update public.challenges set challenger_id = $2 where id = $1", [id, first]);
    const r = await asCaller(db, player(second), (tx) => tx.query(CLAIM, [id, second]));
    assert.equal(r.affectedRows, 0);
    assert.equal((await challenge(id)).challenger_id, first);
  });

  test("a player can't claim a challenge in someone else's name", async () => {
    const [creator, me, victim] = [await newPlayer(db), await newPlayer(db), await newPlayer(db)];
    const id = await storedChallenge(creator);
    assert.match((await failureOf(db, player(me), CLAIM, [id, victim])) ?? "", /row-level security/);
    assert.equal((await challenge(id)).challenger_id, null);
  });

  test("a challenger can't change the creator's side of a challenge", async () => {
    const [creator, me] = [await newPlayer(db), await newPlayer(db)];
    const id = await storedChallenge(creator);
    const err = await failureOf(db, player(me), "update public.challenges set creator_team_rating = 1 where id = $1", [
      id,
    ]);
    assert.match(err ?? "", /permission denied/);
    assert.equal(Number((await challenge(id)).creator_team_rating), 80);
  });

  test("a creator can't delete a challenge from the browser", async () => {
    const me = await newPlayer(db);
    const id = await storedChallenge(me);
    assert.match(
      (await failureOf(db, player(me), "delete from public.challenges where id = $1", [id])) ?? "",
      /permission denied/,
    );
    assert.ok(await challenge(id));
  });

  test(
    "a new challenge can't arrive already claimed by another player",
    { todo: "violations.md: a new challenge can name its own challenger" },
    async () => {
      const [me, victim] = [await newPlayer(db), await newPlayer(db)];
      const err = await failureOf(
        db,
        player(me),
        `insert into public.challenges (creator_id, creator_name, category, pool, creator_roster, creator_series,
         creator_team_rating, challenger_id, challenger_team_rating, completed_at)
       values ($1, 'Me', 'modern-day', '[]', '[]', '{}', 99, $2, 10, now())`,
        [me, victim],
      );
      assert.notEqual(err, null, "the forged, already-claimed challenge was stored");
    },
  );

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("a challenge without a pool is refused", async () => {
    const me = await newPlayer(db);
    const err = await failureOf(
      db,
      player(me),
      `insert into public.challenges (creator_id, creator_name, category, creator_roster, creator_series, creator_team_rating)
     values ($1, 'Me', 'modern-day', '[]', '{}', 80)`,
      [me],
    );
    assert.match(err ?? "", /null value in column "pool"/);
  });

  test("claiming a challenge id that doesn't exist changes nothing", async () => {
    const me = await newPlayer(db);
    const r = await asCaller(db, player(me), (tx) => tx.query(CLAIM, [randomUUID(), me]));
    assert.equal(r.affectedRows, 0);
  });
});
