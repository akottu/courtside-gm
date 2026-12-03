/**
 * public.group_matches (db/schema/05-groups.sql): who can read a group draft,
 * that nobody but the server writes one, and the checks on size, status, mode,
 * format, pace and visibility.
 *
 * Readers (db/DESIGN.md): its seated members (is_group_member), the host
 * (even one without a seat), any signed-in player while it's public and
 * `waiting`, and anyone once it's `done`. Visitors join through peek_group.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import {
  PERMISSION_DENIED,
  browserPrivileges,
  newCode,
  newGroup,
  rowsAs,
  seat,
} from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/groupMatches", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const READ_GROUP = "select id from public.group_matches where id = $1";

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a seated member reads their private, active group", async () => {
    const g = await newGroup(db, { status: "active", visibility: "private" });
    const member = await newPlayer(db);
    await seat(db, g.id, member);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: member }, READ_GROUP, [g.id]), [{ id: g.id }]);
  });

  test("a host who runs the draft without a seat still reads their group", async () => {
    const g = await newGroup(db, { status: "active", hostPlays: false });
    assert.deepEqual(await rowsAs(db, { as: "player", userId: g.host }, READ_GROUP, [g.id]), [{ id: g.id }]);
  });

  test("any signed-in player reads a public group that's waiting for players", async () => {
    const g = await newGroup(db, { status: "waiting", visibility: "public" });
    const stranger = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, READ_GROUP, [g.id]), [{ id: g.id }]);
  });

  test("a visitor reads a finished private group (results are public)", async () => {
    const g = await newGroup(db, { status: "done", visibility: "private" });
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, READ_GROUP, [g.id]), [{ id: g.id }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a signed-in player without a seat can't read a private group that's waiting", async () => {
    const g = await newGroup(db, { status: "waiting", visibility: "private" });
    const stranger = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, READ_GROUP, [g.id]), []);
  });

  test("a signed-in player without a seat can't read a public group once it's under way", async () => {
    const g = await newGroup(db, { status: "active", visibility: "public" });
    const stranger = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: stranger }, READ_GROUP, [g.id]), []);
  });

  test("a visitor can't read a group that isn't finished, public or not", async () => {
    const waiting = await newGroup(db, { status: "waiting", visibility: "public" });
    const active = await newGroup(db, { status: "active", visibility: "public" });
    const cancelled = await newGroup(db, { status: "cancelled", visibility: "public" });
    const rows = await rowsAs(db, { as: "visitor" }, "select id from public.group_matches where id in ($1, $2, $3)", [
      waiting.id,
      active.id,
      cancelled.id,
    ]);
    assert.deepEqual(rows, []);
  });

  test("a host can't finish their own group by hand (no update permission)", async () => {
    const g = await newGroup(db, { status: "active" });
    await assert.rejects(
      asCaller(db, { as: "player", userId: g.host }, (tx) =>
        tx.query("update public.group_matches set status = 'done', results = '{}' where id = $1", [g.id]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query("select status from public.group_matches where id = $1", [g.id]);
    assert.deepEqual(r.rows, [{ status: "active" }]);
  });

  test("browsers may only read groups: visitors and players hold select and nothing else", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.group_matches"), ["anon:select", "authenticated:select"]);
  });

  // ── Invalid input: the server writes a bad row ───────────────────────────────

  /** The server inserts a group with one column overridden; resolves to the error, or null. */
  async function insertWith(column: string, value: unknown): Promise<string | null> {
    const host = await newPlayer(db);
    return asCaller(db, { as: "server" }, async (tx) => {
      try {
        const size = column === "size" ? "" : "size, ";
        const sizeValue = column === "size" ? "" : "4, ";
        await tx.query(
          `insert into public.group_matches (code, category, host_id, host_name, ${size}${column})
         values ($1, 'modern-day', $2, 'H', ${sizeValue}$3)`,
          [newCode(), host, value],
        );
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    });
  }

  test("the server can store groups of 2 and of 8 players", async () => {
    assert.equal(await insertWith("size", 2), null);
    assert.equal(await insertWith("size", 8), null);
  });

  test("a group of 1 or of 9 players is refused", async () => {
    assert.match((await insertWith("size", 1)) ?? "", /group_matches_size_valid/);
    assert.match((await insertWith("size", 9)) ?? "", /group_matches_size_valid/);
  });

  test("a group with no size is refused", async () => {
    assert.match((await insertWith("size", null)) ?? "", /null value in column "size"/);
  });

  test("the server can store The Cut, a rounds format, a live pace and a public group", async () => {
    assert.equal(await insertWith("mode", "gauntlet"), null);
    assert.equal(await insertWith("format", "rounds"), null);
    assert.equal(await insertWith("pace", "live"), null);
    assert.equal(await insertWith("visibility", "public"), null);
  });

  for (const [column, value, constraint] of [
    ["status", "forfeit", "group_matches_status_valid"],
    ["mode", "mystery", "group_matches_mode_valid"],
    ["format", "blitz", "group_matches_format_valid"],
    ["pace", "turbo", "group_matches_pace_valid"],
    ["visibility", "friends", "group_matches_visibility_valid"],
  ]) {
    test(`a group with ${column} "${value}" is refused`, async () => {
      assert.match((await insertWith(column, value)) ?? "", new RegExp(constraint));
    });
  }
});
