/**
 * public.match_secret_states (db/schema/04-matches.sql): in Mystery, the real
 * draft for each version while matches.state shows a masked one. Server only:
 * RLS on, no policies, no browser grants. Reading it would unmask the player
 * up for bid. Inserting the next version is the server's write lock.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, browserPrivileges, newMatch, rowsAs } from "../../helpers/dbTrust/matchesGroups";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("matches/matchSecretStates", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const REAL_STATE = "select state from public.match_secret_states where match_id = $1 and version = 0";

  /** Starting state: a Mystery match whose row is masked and whose real draft is stored. */
  async function maskedMystery() {
    const m = await newMatch(db, { mode: "mystery", state: { currentPlayer: { name: "???" } } });
    await db.query("insert into public.match_secret_states (match_id, version, state) values ($1, 0, $2)", [
      m.id,
      JSON.stringify({ currentPlayer: { name: "Hidden Star" } }),
    ]);
    return m;
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server reads the real Mystery draft", async () => {
    const m = await maskedMystery();
    assert.deepEqual(await rowsAs(db, { as: "server" }, REAL_STATE, [m.id]), [
      { state: { currentPlayer: { name: "Hidden Star" } } },
    ]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player in the Mystery match is refused reading the real draft (permission denied)", async () => {
    const m = await maskedMystery();
    await assert.rejects(rowsAs(db, { as: "player", userId: m.guest! }, REAL_STATE, [m.id]), PERMISSION_DENIED);
  });

  test("a visitor is refused reading the real draft (permission denied)", async () => {
    const m = await maskedMystery();
    await assert.rejects(rowsAs(db, { as: "visitor" }, REAL_STATE, [m.id]), PERMISSION_DENIED);
  });

  test("a player can't take the server's write lock by inserting the next version (permission denied)", async () => {
    const m = await maskedMystery();
    await assert.rejects(
      asCaller(db, { as: "player", userId: m.host }, (tx) =>
        tx.query("insert into public.match_secret_states (match_id, version, state) values ($1, 1, '{}')", [m.id]),
      ),
      PERMISSION_DENIED,
    );
    const r = await db.query("select version from public.match_secret_states where match_id = $1", [m.id]);
    assert.deepEqual(r.rows, [{ version: 0 }]);
  });

  test("visitors and players hold no privilege at all on Mystery's real drafts", async () => {
    assert.deepEqual(await browserPrivileges(db, "public.match_secret_states"), []);
  });
});
