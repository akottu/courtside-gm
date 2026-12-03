/**
 * public.match_secrets (db/schema/04-matches.sql): the seed that decides a
 * match's pool and dice. Server only: RLS on, no policies, no browser grants.
 * A player who could read it could predict every series before bidding.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, browserPrivileges, newMatch, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("matches/matchSecrets", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const SEED_OF = "select seed from public.match_secrets where match_id = $1";

  /** Starting state: an active match with its seed stored. */
  async function seededMatch() {
    const m = await newMatch(db);
    await db.query("insert into public.match_secrets (match_id, seed) values ($1, 'seed-of-the-match')", [m.id]);
    return m;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads a match's seed", async () => {
    const m = await seededMatch();
    assert.deepEqual(await rowsAs(db, { as: "server" }, SEED_OF, [m.id]), [{ seed: "seed-of-the-match" }]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player in the match is refused reading its seed (permission denied)", async () => {
    const m = await seededMatch();
    await assert.rejects(rowsAs(db, { as: "player", userId: m.host }, SEED_OF, [m.id]), PERMISSION_DENIED);
  });

  test("a visitor is refused reading any match's seed (permission denied)", async () => {
    const m = await seededMatch();
    await assert.rejects(rowsAs(db, { as: "visitor" }, SEED_OF, [m.id]), PERMISSION_DENIED);
  });

  test("a player can't replace their match's seed (permission denied)", async () => {
    const m = await seededMatch();
    await assert.rejects(
      asCaller(db, { as: "player", userId: m.guest! }, (tx) =>
        tx.query("update public.match_secrets set seed = 'chosen' where match_id = $1", [m.id]),
      ),
      PERMISSION_DENIED,
    );
    assert.deepEqual((await db.query(SEED_OF, [m.id])).rows, [{ seed: "seed-of-the-match" }]);
  });

  test("visitors and players hold no privilege at all on match seeds", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.match_secrets"), []);
  });
});
