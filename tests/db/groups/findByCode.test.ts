/**
 * public.find_by_code(code) (db/schema/05-groups.sql): a typed join code →
 * the waiting group ('group') or head-to-head match ('duel') it belongs to.
 * Anyone may call it. Codes are matched exactly, ignoring case; a game that
 * has started (or ended) can't be found.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { newPlayer, schemaDb } from "../../helpers/db";
import { newGroup, newMatch, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/findByCode", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const FIND = "select kind, id from public.find_by_code($1)";

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor typing a waiting group's code in lower case finds the group", async () => {
    const g = await newGroup(db, { status: "waiting", visibility: "private" });
    assert.deepEqual(await rowsAs(db, { as: "visitor" }, FIND, [g.code.toLowerCase()]), [{ kind: "group", id: g.id }]);
  });

  test("a signed-in player typing a waiting match's code finds the match", async () => {
    const m = await newMatch(db, { status: "waiting", guest: null, visibility: "private" });
    const player = await newPlayer(db);
    assert.deepEqual(await rowsAs(db, { as: "player", userId: player }, FIND, [m.code]), [{ kind: "duel", id: m.id }]);
  });

  // ── Sad path: the game has left the lobby ────────────────────────────────────

  test("the code of a group or match that has started or ended finds nothing", async () => {
    const codes = [
      (await newGroup(db, { status: "active" })).code,
      (await newGroup(db, { status: "done" })).code,
      (await newMatch(db, { status: "active" })).code,
      (await newMatch(db, { status: "cancelled", guest: null })).code,
    ];
    for (const code of codes) assert.deepEqual(await rowsAs(db, { as: "visitor" }, FIND, [code]), [], code);
  });

  // ── Invalid input ────────────────────────────────────────────────────────────

  test("an unknown, partial, empty or missing code finds nothing", async () => {
    const g = await newGroup(db, { status: "waiting" });
    for (const code of ["ZZZZZZZZZ", g.code.slice(0, 4), "", null]) {
      assert.deepEqual(await rowsAs(db, { as: "visitor" }, FIND, [code]), [], String(code));
    }
  });

  test("a code made of wildcards finds nothing, even with games waiting", async () => {
    await newGroup(db, { status: "waiting" });
    await newMatch(db, { status: "waiting", guest: null });
    for (const code of ["%", "_%", "*"]) assert.deepEqual(await rowsAs(db, { as: "visitor" }, FIND, [code]), [], code);
  });
});
