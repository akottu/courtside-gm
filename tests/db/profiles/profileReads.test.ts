/**
 * Action: someone reads public.profiles through Supabase's API, as a signed-in
 * player, a visitor or the server, either from the table
 * (`select … from profiles`) or their own row through `get_my_profile()`.
 *
 * db/schema/01-profiles.sql: everyone may read the columns other pages show
 * (name, avatar, username, title, streak). Coins, purchases, unlocks, the email
 * setting and the rest are the player's own: they read them only through
 * get_my_profile(), which answers for the caller.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb } from "../../helpers/db";
import { PERMISSION_DENIED, playerWith, privilegeByRole, profileOf } from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("profiles/profileReads", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const PUBLIC = "id, display_name, avatar_url, username, gm_title, gm_title_reason, streak_count";
  /** Every column only the player (and the server) may read, with the value playerWith gives it below. */
  const PRIVATE = [
    "email_notifications",
    "coins",
    "purchased_pools",
    "purchased_cosmetics",
    "unlocked_pools",
    "streak_last_date",
    "best_streak",
    "gm_title_basis",
    "gm_title_updated_at",
    "created_at",
  ];

  const richPlayer = () =>
    playerWith(db, {
      display_name: "Rich GM",
      avatar_url: 'style:{"d":"pine","r":"gold"}',
      username: null,
      coins: 4321,
      purchased_pools: ["all-time"],
      unlocked_pools: ["nineties"],
      gm_title: "Closer",
      gm_title_reason: "won late",
      streak_count: 3,
      streak_last_date: "2026-12-01",
      best_streak: 9,
    });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("anyone, signed out included, reads another player's name, avatar, username, title and streak", async () => {
    const id = await richPlayer();
    const reader = await playerWith(db);
    for (const caller of [{ as: "visitor" } as const, { as: "player", userId: reader } as const]) {
      const row = await asCaller(db, caller, (tx) => profileOf(tx, id, PUBLIC));
      assert.deepEqual(
        row,
        {
          id,
          display_name: "Rich GM",
          avatar_url: 'style:{"d":"pine","r":"gold"}',
          username: null,
          gm_title: "Closer",
          gm_title_reason: "won late",
          streak_count: 3,
        },
        caller.as,
      );
    }
  });

  test("a player reads their whole row, coins, purchases and email setting included, through get_my_profile()", async () => {
    const id = await richPlayer();
    const row = await asCaller(db, { as: "player", userId: id }, async (tx) => {
      const r = await tx.query<Record<string, unknown>>(
        `select id, coins, purchased_pools, unlocked_pools, email_notifications, best_streak,
                streak_last_date::text as streak_last_date
           from public.get_my_profile()`,
      );
      return r.rows;
    });
    assert.deepEqual(row, [
      {
        id,
        coins: 4321,
        purchased_pools: ["all-time"],
        unlocked_pools: ["nineties"],
        email_notifications: true,
        best_streak: 9,
        streak_last_date: "2026-12-01",
      },
    ]);
  });

  test("the server reads every column of any profile", async () => {
    const id = await richPlayer();
    const row = await asCaller(db, { as: "server" }, (tx) => profileOf<{ coins: number }>(tx, id, "coins"));
    assert.deepEqual(row, { coins: 4321 });
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("nobody but the player reads their coins, purchases, unlocks, email setting or other private columns from the table", async () => {
    const id = await richPlayer();
    const reader = await playerWith(db);
    for (const caller of [
      { as: "visitor" } as const,
      { as: "player", userId: reader } as const,
      { as: "player", userId: id } as const,
    ]) {
      for (const column of PRIVATE) {
        await assert.rejects(
          asCaller(db, caller, (tx) => profileOf(tx, id, column)),
          PERMISSION_DENIED,
          `${caller.as} ${column}`,
        );
      }
    }
  });

  test("get_my_profile() answers only for the caller: another player's row never comes back", async () => {
    const id = await richPlayer();
    const other = await playerWith(db);
    const rows = await asCaller(db, { as: "player", userId: other }, async (tx) => {
      const r = await tx.query<{ id: string }>("select id from public.get_my_profile() where id = $1", [id]);
      return r.rows;
    });
    assert.deepEqual(rows, []);
  });

  test("a signed-out visitor can't run get_my_profile()", async () => {
    await assert.rejects(
      asCaller(db, { as: "visitor" }, (tx) => tx.query("select * from public.get_my_profile()")),
      PERMISSION_DENIED,
    );
    assert.deepEqual(await privilegeByRole(db, "function", "public.get_my_profile()", "execute"), {
      anon: false,
      authenticated: true,
      service_role: true,
    });
  });
});
