/**
 * Table public.poll_votes (db/schema/09-site.sql): daily poll votes, written and
 * read only by the server (/api/poll). One vote per voter (account id or
 * 'v:' + browser id) per poll day, and it's final: the route saves with
 * `on conflict (poll, voter) do nothing` (supabase upsert, ignoreDuplicates).
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { failureOf, hasTablePrivilege, player, server, visitor } from "../../helpers/dbTrust/socialSite";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("site/pollVotes", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  after(() => db.close());

  const POLL = "2026-11-26";
  /** The route's write: the first vote stands, later ones are ignored. */
  const VOTE = `insert into public.poll_votes (poll, voter, user_id, choice) values ($1, $2, $3, $4)
  on conflict (poll, voter) do nothing`;

  async function votesOf(voter: string) {
    const r = await db.query<{ poll: string; choice: number }>(
      "select poll, choice from public.poll_votes where voter = $1 order by poll",
      [voter],
    );
    return r.rows;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server records a signed-out visitor's vote", async () => {
    const voter = `v:${randomUUID()}`;
    const rows = await asCaller(db, server, async (tx) => {
      await tx.query(VOTE, [POLL, voter, null, 1]);
      return (await tx.query("select choice from public.poll_votes where voter = $1", [voter])).rows;
    });
    assert.deepEqual(rows, [{ choice: 1 }]);
  });

  test("the same voter can vote again on the next day's poll", async () => {
    const voter = `v:${randomUUID()}`;
    await db.query(VOTE, [POLL, voter, null, 0]);
    await db.query(VOTE, ["2026-11-27", voter, null, 1]);
    assert.deepEqual(await votesOf(voter), [
      { poll: POLL, choice: 0 },
      { poll: "2026-11-27", choice: 1 },
    ]);
  });

  // ── Sad path ─────────────────────────────────────────────────────────────────

  test("a second vote on the same day's poll is ignored and the first stands", async () => {
    const me = await newPlayer(db);
    await db.query(VOTE, [POLL, me, me, 0]);
    await db.query(VOTE, [POLL, me, me, 1]);
    assert.deepEqual(await votesOf(me), [{ poll: POLL, choice: 0 }]);
  });

  test("a plain second insert for the same voter and day is refused", async () => {
    const voter = `v:${randomUUID()}`;
    await db.query(VOTE, [POLL, voter, null, 0]);
    const err = await failureOf(db, server, "insert into public.poll_votes (poll, voter, choice) values ($1, $2, 1)", [
      POLL,
      voter,
    ]);
    assert.match(err ?? "", /poll_votes_pkey/);
  });

  test("signed-out visitors and signed-in players can't read or vote directly", async () => {
    const me = await newPlayer(db);
    for (const [caller, role] of [
      [visitor, "anon"],
      [player(me), "authenticated"],
    ] as const) {
      assert.match((await failureOf(db, caller, "select 1 from public.poll_votes")) ?? "", /permission denied/, role);
      assert.match((await failureOf(db, caller, VOTE, [POLL, me, me, 1])) ?? "", /permission denied/, role);
      for (const priv of ["select", "insert", "update", "delete"])
        assert.equal(await hasTablePrivilege(db, role, "poll_votes", priv), false, `${role} ${priv}`);
    }
    assert.deepEqual(await votesOf(me), []);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("a choice other than 0 or 1 is refused", async () => {
    const voter = `v:${randomUUID()}`;
    assert.match((await failureOf(db, server, VOTE, [POLL, voter, null, 2])) ?? "", /check constraint/);
    assert.deepEqual(await votesOf(voter), []);
  });

  test("a vote without a voter is refused", async () => {
    assert.match((await failureOf(db, server, VOTE, [POLL, null, null, 1])) ?? "", /null value in column "voter"/);
  });
});
