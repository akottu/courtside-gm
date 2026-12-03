/**
 * public.peek_group(id) (db/schema/05-groups.sql): the join screen's look at a
 * group. Anyone may call it (visitors included); it returns the group and its
 * seats only while the group is `waiting`, and never the seed, guest tokens,
 * sealed lists or round bids.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { newGroup, newGuestId, rowsAs, seat } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/peekGroup", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  type Peek = { match: { id: string; code: string; status: string }; members: { user_id: string; name: string }[] };
  const PEEK = "select match, members from public.peek_group($1)";

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor peeks a waiting private group and sees it and its seats in the order they joined", async () => {
    const g = await newGroup(db, { status: "waiting", visibility: "private", hostPlays: false });
    const first = await newPlayer(db);
    await seat(db, g.id, first, "First");
    const guest = newGuestId();
    await seat(db, g.id, guest, "Second");
    const rows = await rowsAs<Peek>(db, { as: "visitor" }, PEEK, [g.id]);
    assert.equal(rows.length, 1);
    assert.deepEqual(
      { id: rows[0].match.id, code: rows[0].match.code, status: rows[0].match.status },
      { id: g.id, code: g.code, status: "waiting" },
    );
    assert.deepEqual(
      rows[0].members.map((m) => [m.user_id, m.name]),
      [
        [first, "First"],
        [guest, "Second"],
      ],
    );
  });

  test("a waiting group nobody has joined comes back with an empty seat list", async () => {
    const g = await newGroup(db, { status: "waiting", hostPlays: false });
    const stranger = await newPlayer(db);
    const rows = await rowsAs<Peek>(db, { as: "player", userId: stranger }, PEEK, [g.id]);
    assert.deepEqual(rows[0].members, []);
  });

  test("peeking a waiting group reveals no seed, guest token, sealed list or round bid", async () => {
    const g = await newGroup(db, { status: "waiting" });
    const guest = newGuestId();
    const token = randomUUID();
    await seat(db, g.id, guest, "Guest");
    await db.query("insert into public.group_secrets (match_id, seed) values ($1, 'SEED-peek-group')", [g.id]);
    await db.query("insert into public.guest_tokens (guest_id, token, match_id) values ($1, $2, $3)", [
      guest,
      token,
      g.id,
    ]);
    await db.query("insert into public.group_lists (match_id, user_id, list) values ($1, $2, $3)", [
      g.id,
      g.host,
      JSON.stringify([{ id: "LIST-peek-group" }]),
    ]);
    await db.query(
      "insert into public.group_round_bids (match_id, user_id, turn, passed, amount) values ($1, $2, 0, false, 987654)",
      [g.id, guest],
    );
    const text = JSON.stringify(await rowsAs(db, { as: "visitor" }, PEEK, [g.id]));
    assert.ok(text.includes(g.id), "the group itself comes back");
    for (const secret of ["SEED-peek-group", token, "LIST-peek-group", "987654"]) {
      assert.ok(!text.includes(secret), `${secret} leaked: ${text}`);
    }
  });

  // ── Sad path: a group that has left the lobby ────────────────────────────────

  for (const status of ["active", "done", "cancelled"]) {
    test(`peeking a group that is ${status} returns nothing`, async () => {
      const g = await newGroup(db, { status });
      assert.deepEqual(await rowsAs(db, { as: "visitor" }, PEEK, [g.id]), []);
    });
  }

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("peeking an id no group has, or no id, returns nothing", async () => {
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, PEEK, ["00000000-0000-4000-8000-000000000000"]), []);
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, PEEK, [null]), []);
  });

  test("peeking with something that isn't an id is refused as invalid input", async () => {
    await assert.rejects(rowsAs(db, { as: "visitor" }, PEEK, ["ABC123"]), /invalid input syntax for type uuid/);
  });
});
