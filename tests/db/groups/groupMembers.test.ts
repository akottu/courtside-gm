/**
 * public.group_members (db/schema/05-groups.sql): the seats in a group draft.
 * Readable by everyone (policy `using (true)`, a known gap in
 * docs/standards/violations.md, so it isn't pinned here as intent). Only the
 * server seats players, marks them submitted, and sets places and ratings.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import {
  PERMISSION_DENIED,
  browserPrivileges,
  newGroup,
  newGuestId,
  rowsAs,
  seat,
} from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/groupMembers", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const SEATS = "select user_id, name, submitted from public.group_members where match_id = $1 order by name";

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a member reads every seat in their group, guests included", async () => {
    const g = await newGroup(db, { status: "active", hostPlays: false });
    const member = await newPlayer(db);
    const guest = newGuestId();
    await seat(db, g.id, member, "Ann");
    await seat(db, g.id, guest, "Bo (guest)");
    assert.deepEqual(await rowsAs(db, { as: "player", userId: member }, SEATS, [g.id]), [
      { user_id: member, name: "Ann", submitted: false },
      { user_id: guest, name: "Bo (guest)", submitted: false },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't take a seat in a group directly (no insert permission)", async () => {
    const g = await newGroup(db, { status: "waiting", visibility: "public" });
    const intruder = await newPlayer(db);
    await assert.rejects(
      asCaller(db, { as: "player", userId: intruder }, (tx) =>
        tx.query("insert into public.group_members (match_id, user_id, name) values ($1, $2, 'Me')", [g.id, intruder]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query("select 1 from public.group_members where match_id = $1 and user_id = $2", [
      g.id,
      intruder,
    ]);
    assert.equal(r.rows.length, 0);
  });

  test("a member can't mark themselves submitted or give themselves first place (no update permission)", async () => {
    const g = await newGroup(db, { status: "active", hostPlays: false });
    const member = await newPlayer(db);
    await seat(db, g.id, member);
    await assert.rejects(
      asCaller(db, { as: "player", userId: member }, (tx) =>
        tx.query("update public.group_members set submitted = true, place = 1 where match_id = $1 and user_id = $2", [
          g.id,
          member,
        ]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query("select submitted, place from public.group_members where match_id = $1", [g.id]);
    assert.deepEqual(r.rows, [{ submitted: false, place: null }]);
  });

  test("a host can't remove a member from their group (no delete permission)", async () => {
    const g = await newGroup(db, { status: "waiting" });
    const member = await newPlayer(db);
    await seat(db, g.id, member);
    await assert.rejects(
      asCaller(db, { as: "player", userId: g.host }, (tx) =>
        tx.query("delete from public.group_members where match_id = $1 and user_id = $2", [g.id, member]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query("select 1 from public.group_members where match_id = $1 and user_id = $2", [g.id, member]);
    assert.equal(r.rows.length, 1);
  });

  test("browsers may only read seats: visitors and players hold select and nothing else", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.group_members"), ["anon:select", "authenticated:select"]);
  });
});
