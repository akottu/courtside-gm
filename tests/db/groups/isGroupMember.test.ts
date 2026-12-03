/**
 * public.is_group_member(match) (db/schema/05-groups.sql): is the caller
 * seated in this group? The group policies use it. It takes no user: it
 * answers only for whoever is calling (auth.uid()).
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import type { Caller } from "../../helpers/db";
import { newPlayer, schemaDb } from "../../helpers/db";
import { newGroup, newGuestId, rowsAs, seat } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/isGroupMember", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  async function isMember(caller: Caller, groupId: string | null): Promise<boolean | null> {
    const rows = await rowsAs<{ member: boolean | null }>(db, caller, "select public.is_group_member($1) as member", [
      groupId,
    ]);
    return rows[0].member;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a seated player is told they're a member", async () => {
    const g = await newGroup(db, { status: "active", hostPlays: false });
    const player = await newPlayer(db);
    await seat(db, g.id, player);
    assert.equal(await isMember({ as: "player", userId: player }, g.id), true);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player seated in a different group is told they're not a member of this one", async () => {
    const mine = await newGroup(db, { status: "active", hostPlays: false });
    const other = await newGroup(db, { status: "active" });
    const player = await newPlayer(db);
    await seat(db, mine.id, player);
    assert.equal(await isMember({ as: "player", userId: player }, other.id), false);
  });

  test("a host running the draft without a seat isn't a member", async () => {
    const g = await newGroup(db, { status: "active", hostPlays: false });
    await seat(db, g.id, await newPlayer(db));
    assert.equal(await isMember({ as: "player", userId: g.host }, g.id), false);
  });

  test("a visitor isn't a member, even of a group with guest seats", async () => {
    const g = await newGroup(db, { status: "active" });
    await seat(db, g.id, newGuestId(), "Guest");
    assert.equal(await isMember({ as: "visitor" }, g.id), false);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("asking about a group that doesn't exist, or no group, answers no", async () => {
    const player = await newPlayer(db);
    assert.equal(await isMember({ as: "player", userId: player }, "00000000-0000-4000-8000-000000000000"), false);
    assert.equal(await isMember({ as: "player", userId: player }, null), false);
  });

  test("asking with something that isn't a group id is refused as invalid input", async () => {
    const player = await newPlayer(db);
    await assert.rejects(
      rowsAs(db, { as: "player", userId: player }, "select public.is_group_member($1)", ["ABC123"]),
      /invalid input syntax for type uuid/,
    );
  });
});
