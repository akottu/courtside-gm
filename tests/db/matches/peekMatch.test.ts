/**
 * public.peek_match(id) (db/schema/04-matches.sql): the join screen's look at
 * a match. Anyone may call it (visitors included); it returns the match only
 * while it's `waiting`, and only the matches row: never the seed, Mystery's
 * real draft or anyone's bids, which live in other tables.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { newMatch, placeMatchBid, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("matches/peekMatch", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const PEEK = "select * from public.peek_match($1)";

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor peeks a waiting private match by id and sees its code, host and status", async () => {
    const m = await newMatch(db, { status: "waiting", guest: null, visibility: "private" });
    const rows = await rowsAs<{ id: string; code: string; host_name: string; status: string }>(
      db,
      { as: "visitor" },
      PEEK,
      [m.id],
    );
    assert.equal(rows.length, 1);
    assert.deepEqual(
      { id: rows[0].id, code: rows[0].code, host_name: rows[0].host_name, status: rows[0].status },
      { id: m.id, code: m.code, host_name: "Host GM", status: "waiting" },
    );
  });

  test("a signed-in player who isn't in the match peeks it while it's waiting", async () => {
    const m = await newMatch(db, { status: "waiting", guest: null });
    const stranger = await newPlayer(db);
    assert.equal((await rowsAs(db, { as: "player", userId: stranger }, PEEK, [m.id])).length, 1);
  });

  test("peeking a waiting match reveals no seed, hidden Mystery draft or bid", async () => {
    const m = await newMatch(db, { status: "waiting", guest: null, mode: "mystery", state: { masked: true } });
    await db.query("insert into public.match_secrets (match_id, seed) values ($1, 'SEED-peek-secret')", [m.id]);
    await db.query("insert into public.match_secret_states (match_id, version, state) values ($1, 0, $2)", [
      m.id,
      JSON.stringify({ name: "HIDDEN-peek-player" }),
    ]);
    await placeMatchBid(db, m.id, m.host, { amount: 7, list: [{ id: "BID-peek-list" }] });
    const text = JSON.stringify(await rowsAs(db, { as: "visitor" }, PEEK, [m.id]));
    assert.ok(text.includes(m.id), "the match itself comes back");
    for (const secret of ["SEED-peek-secret", "HIDDEN-peek-player", "BID-peek-list"]) {
      assert.ok(!text.includes(secret), `${secret} leaked: ${text}`);
    }
  });

  // ── Sad path: a match that has left the lobby ────────────────────────────────

  for (const status of ["active", "done", "forfeit", "cancelled"]) {
    test(`peeking a match that is ${status} returns nothing`, async () => {
      const m = await newMatch(db, { status });
      assert.deepEqual(await rowsAs(db, { as: "visitor" }, PEEK, [m.id]), []);
    });
  }

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("peeking an id no match has, or no id, returns nothing", async () => {
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, PEEK, ["00000000-0000-4000-8000-000000000000"]), []);
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, PEEK, [null]), []);
  });

  test("peeking with something that isn't an id is refused as invalid input", async () => {
    await assert.rejects(rowsAs(db, { as: "visitor" }, PEEK, ["ABC123"]), /invalid input syntax for type uuid/);
  });
});
