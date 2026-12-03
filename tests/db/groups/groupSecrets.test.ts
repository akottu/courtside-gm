/**
 * public.group_secrets (db/schema/05-groups.sql): the seed for a group's pool
 * and dice. Server only: RLS on, no policies, no browser grants. A member who
 * could read it could predict every series before sending a list.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, browserPrivileges, newGroup, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("groups/groupSecrets", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const SEED_OF = "select seed from public.group_secrets where match_id = $1";

  /** Starting state: an active group (host seated) with its seed stored. */
  async function seededGroup() {
    const g = await newGroup(db, { status: "active" });
    await db.query("insert into public.group_secrets (match_id, seed) values ($1, 'seed-of-the-group')", [g.id]);
    return g;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads a group's seed", async () => {
    const g = await seededGroup();
    assert.deepEqual(await rowsAs(db, { as: "server" }, SEED_OF, [g.id]), [{ seed: "seed-of-the-group" }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a seated member is refused reading the group's seed (permission denied)", async () => {
    const g = await seededGroup();
    await assert.rejects(rowsAs(db, { as: "player", userId: g.host }, SEED_OF, [g.id]), PERMISSION_DENIED);
  });

  test("a visitor is refused reading a finished group's seed (permission denied)", async () => {
    const g = await newGroup(db, { status: "done" });
    await db.query("insert into public.group_secrets (match_id, seed) values ($1, 'seed-done')", [g.id]);
    await assert.rejects(rowsAs(db, { as: "visitor" }, SEED_OF, [g.id]), PERMISSION_DENIED);
  });

  test("a host can't replace their group's seed (permission denied)", async () => {
    const g = await seededGroup();
    await assert.rejects(
      asCaller(db, { as: "player", userId: g.host }, (tx) =>
        tx.query("update public.group_secrets set seed = 'chosen' where match_id = $1", [g.id]),
      ),
      PERMISSION_DENIED,
    );
    assert.deepEqual((await db.query(SEED_OF, [g.id])).rows, [{ seed: "seed-of-the-group" }]);
  });

  test("visitors and players hold no privilege at all on group seeds", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.group_secrets"), []);
  });
});
