/**
 * Action: the server credits coins with award_coins_server(uid, amount)
 * (src/server/rewards.ts after the ledger insert; also rating pay, payouts,
 * tournaments, head-to-head and group results).
 *
 * db/schema/07-economy.sql: `update profiles set coins = coins + amount`, run
 * only by service_role (revoked from public, anon and authenticated).
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb, type Caller } from "../../helpers/db";
import {
  errorCodeOf,
  PERMISSION_DENIED,
  playerWith,
  privilegeByRole,
  profileOf,
} from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("economy/awardCoinsServer", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /**
   * The action: award_coins_server(uid, amount) as `caller`, then the coins of
   * `watch` read in the same transaction (before it's rolled back).
   */
  async function award(caller: Caller, uid: string, amount: number | null, watch: string[] = [uid]) {
    return asCaller(db, caller, async (tx) => {
      await tx.query("select public.award_coins_server($1, $2)", [uid, amount]);
      const coins: (number | undefined)[] = [];
      for (const id of watch) coins.push((await profileOf<{ coins: number }>(tx, id, "coins"))?.coins);
      return coins;
    });
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server's award adds the amount to that player's coins only", async () => {
    const winner = await playerWith(db, { coins: 200 });
    const other = await playerWith(db, { coins: 200 });
    assert.deepEqual(await award({ as: "server" }, winner, 150, [winner, other]), [350, 200]);
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("visitors and players have no permission to run award_coins_server; the server has", async () => {
    assert.deepEqual(await privilegeByRole(db, "function", "public.award_coins_server(uuid, integer)", "execute"), {
      anon: false,
      authenticated: false,
      service_role: true,
    });
  });

  test("a signed-in player calling award_coins_server( for themselves is refused", async () => {
    const me = await playerWith(db, { coins: 200 });
    await assert.rejects(award({ as: "player", userId: me }, me, 10000), PERMISSION_DENIED);
  });

  test("a signed-out visitor calling award_coins_server( is refused", async () => {
    const id = await playerWith(db, { coins: 200 });
    await assert.rejects(award({ as: "visitor" }, id, 10000), PERMISSION_DENIED);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an award to an id with no profile creates none and changes no one else's coins", async () => {
    const ghost = randomUUID();
    const bystander = await playerWith(db, { coins: 200 });
    assert.deepEqual(await award({ as: "server" }, ghost, 150, [ghost, bystander]), [undefined, 200]);
  });

  test("an award with no amount is refused", async () => {
    const id = await playerWith(db, { coins: 200 });
    assert.equal(await errorCodeOf(award({ as: "server" }, id, null)), "23502");
  });

  test(
    "a negative award is refused",
    { todo: "violations.md: award_coins_server takes a negative amount" },
    async () => {
      // Zero is left alone: callers pass a game's total, which can be 0 for a loss.
      const id = await playerWith(db, { coins: 200 });
      assert.notEqual(await errorCodeOf(award({ as: "server" }, id, -500)), null);
    },
  );
});
