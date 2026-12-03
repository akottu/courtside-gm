/**
 * public.group_lists (db/schema/05-groups.sql): in a sealed group draft, each
 * player's whole bid list. Policy "Members read their own list": only the
 * player whose list it is ever reads it, before or after the group resolves
 * (results reach the others through group_matches.results). Guests' lists
 * (text ids) are read by the server only. Only the server writes lists.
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
describe("groups/groupLists", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const LISTS = "select user_id, list from public.group_lists where match_id = $1";

  /** Starting state: a sealed group of three (host seated) where every seat has sent its list. */
  async function sealedGroupWithLists(status = "active", hostPlays = true) {
    const g = await newGroup(db, { status, format: "sealed", hostPlays });
    const member = await newPlayer(db);
    const guest = newGuestId();
    await seat(db, g.id, member);
    await seat(db, g.id, guest);
    const seated = hostPlays ? [g.host, member, guest] : [member, guest];
    for (const userId of seated) {
      await db.query("insert into public.group_lists (match_id, user_id, list) values ($1, $2, $3)", [
        g.id,
        userId,
        JSON.stringify([{ id: `pick-of-${userId}`, max: 9 }]),
      ]);
    }
    return { ...g, member, guest };
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a member reads their own sealed list", async () => {
    const g = await sealedGroupWithLists();
    assert.deepEqual(await rowsAs(db, { as: "player", userId: g.member }, LISTS, [g.id]), [
      { user_id: g.member, list: [{ id: `pick-of-${g.member}`, max: 9 }] },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("while the draft is live, a member can't read the host's or a guest's list", async () => {
    const g = await sealedGroupWithLists("active");
    const rows = await rowsAs<{ user_id: string }>(db, { as: "player", userId: g.member }, LISTS, [g.id]);
    assert.deepEqual(
      rows.map((r) => r.user_id),
      [g.member],
    );
  });

  test("after the group is done, members still read only their own list", async () => {
    const g = await sealedGroupWithLists("done");
    const rows = await rowsAs<{ user_id: string }>(db, { as: "player", userId: g.host }, LISTS, [g.id]);
    assert.deepEqual(
      rows.map((r) => r.user_id),
      [g.host],
    );
  });

  test("a host running the draft without a seat can't read the players' lists", async () => {
    const g = await sealedGroupWithLists("active", false);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: g.host }, LISTS, [g.id]), []);
  });

  test("a visitor and a signed-in stranger read no lists", async () => {
    const g = await sealedGroupWithLists("done");
    const stranger = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, LISTS, [g.id]), [], "stranger");
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, LISTS, [g.id]), [], "visitor");
  });

  test("a member can't rewrite their list after sending it (no update permission)", async () => {
    const g = await sealedGroupWithLists();
    await assert.rejects(
      asCaller(db, { as: "player", userId: g.member }, (tx) =>
        tx.query(`update public.group_lists set list = '[]' where match_id = $1 and user_id = $2`, [g.id, g.member]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query("select list from public.group_lists where match_id = $1 and user_id = $2", [
      g.id,
      g.member,
    ]);
    assert.deepEqual(r.rows, [{ list: [{ id: `pick-of-${g.member}`, max: 9 }] }]);
  });

  test("browsers may only read lists: visitors and players hold select and nothing else", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.group_lists"), ["anon:select", "authenticated:select"]);
  });
});
