/**
 * Action: someone updates a row of public.profiles through Supabase's API
 * (`update profiles set … where id = …`), as a signed-in player, a visitor or
 * the server.
 *
 * db/schema/01-profiles.sql: players may change only their own display name,
 * avatar, username and email setting (column grants plus the "Users can update
 * own profile" policy). Coins, purchases, unlocks, streaks and titles change
 * only on the server. Sign-up (the insert) is tests/db/profiles/signUp.test.ts.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb } from "../../helpers/db";
import { errorCodeOf, PERMISSION_DENIED, playerWith, profileOf } from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("profiles/profileWrites", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** Every column a player must not change on their own row, with a value to try. */
  const SERVER_COLUMNS: Record<string, string> = {
    id: "gen_random_uuid()",
    coins: "999999",
    purchased_pools: "array['all-time']",
    purchased_cosmetics: "array['gold-court']",
    unlocked_pools: "array['all-time']",
    streak_count: "99",
    streak_last_date: "'2026-01-01'",
    best_streak: "99",
    gm_title: "'Legend'",
    gm_title_reason: "'said so'",
    gm_title_basis: "'none'",
    gm_title_updated_at: "now()",
    created_at: "now()",
  };

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player changes their own display name, avatar, username and email setting", async () => {
    const id = await playerWith(db);
    const row = await asCaller(db, { as: "player", userId: id }, async (tx) => {
      await tx.query(
        `update public.profiles set display_name = 'Hoop Head', avatar_url = 'https://example.test/me.png',
         username = $2, email_notifications = false where id = $1`,
        [id, `hoop${id.slice(0, 8)}`],
      );
      // The email setting is private: a player reads their own row through get_my_profile().
      const r = await tx.query(
        "select display_name, avatar_url, username, email_notifications from public.get_my_profile()",
      );
      return r.rows[0];
    });
    assert.deepEqual(row, {
      display_name: "Hoop Head",
      avatar_url: "https://example.test/me.png",
      username: `hoop${id.slice(0, 8)}`,
      email_notifications: false,
    });
  });

  test("the server can change a player's coins", async () => {
    const id = await playerWith(db, { coins: 200 });
    const row = await asCaller(db, { as: "server" }, async (tx) => {
      await tx.query("update public.profiles set coins = 750 where id = $1", [id]);
      return profileOf(tx, id, "coins");
    });
    assert.deepEqual(row, { coins: 750 });
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a signed-in player can't raise their own coins", async () => {
    const id = await playerWith(db, { coins: 200 });
    await assert.rejects(
      asCaller(db, { as: "player", userId: id }, (tx) =>
        tx.query("update public.profiles set coins = coins + 10000 where id = $1", [id]),
      ),
      PERMISSION_DENIED,
    );
  });

  test("a signed-in player can't change any server-decided column of their own profile", async () => {
    const id = await playerWith(db);
    const changed: string[] = [];
    for (const [column, value] of Object.entries(SERVER_COLUMNS)) {
      const code = await errorCodeOf(
        asCaller(db, { as: "player", userId: id }, (tx) =>
          tx.query(`update public.profiles set ${column} = ${value} where id = $1`, [id]),
        ),
      );
      // 42501 is "permission denied"; anything else means the update got past the grants.
      if (code !== "42501") changed.push(`${column} (${code ?? "updated"})`);
    }
    assert.deepEqual(changed, []);
  });

  test("a signed-in player's update to another player's profile changes nothing", async () => {
    const me = await playerWith(db);
    const them = await playerWith(db, { display_name: "Their Name" });
    const result = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      const r = await tx.query(
        "update public.profiles set display_name = 'Hijacked', email_notifications = false where id = $1",
        [them],
      );
      // Read back as the database owner: another player's email setting isn't the caller's to read.
      await tx.exec("reset role");
      return { updated: r.affectedRows, row: await profileOf(tx, them, "display_name, email_notifications") };
    });
    assert.deepEqual(result, { updated: 0, row: { display_name: "Their Name", email_notifications: true } });
  });

  test("a signed-out visitor can't update any profile", async () => {
    const id = await playerWith(db);
    await assert.rejects(
      asCaller(db, { as: "visitor" }, (tx) =>
        tx.query("update public.profiles set display_name = 'Visitor' where id = $1", [id]),
      ),
      PERMISSION_DENIED,
    );
  });

  test("a signed-in player can't delete their own profile", async () => {
    const id = await playerWith(db);
    await assert.rejects(
      asCaller(db, { as: "player", userId: id }, (tx) => tx.query("delete from public.profiles where id = $1", [id])),
      PERMISSION_DENIED,
    );
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a player can't take a username another player already has (unique)", async () => {
    const taken = `taken${randomUUID().slice(0, 8)}`;
    await playerWith(db, { username: taken });
    const me = await playerWith(db, { username: null });
    const code = await errorCodeOf(
      asCaller(db, { as: "player", userId: me }, (tx) =>
        tx.query("update public.profiles set username = $2 where id = $1", [me, taken]),
      ),
    );
    assert.equal(code, "23505");
  });

  test("a player can't blank their display name to null", async () => {
    const id = await playerWith(db);
    const code = await errorCodeOf(
      asCaller(db, { as: "player", userId: id }, (tx) =>
        tx.query("update public.profiles set display_name = null where id = $1", [id]),
      ),
    );
    assert.equal(code, "23502");
  });

  test("a display name the app refuses (blank or over 24 characters) is refused by the database", async () => {
    const id = await playerWith(db);
    const codes = [];
    for (const name of ["", "x".repeat(5000)]) {
      codes.push(
        await errorCodeOf(
          asCaller(db, { as: "player", userId: id }, (tx) =>
            tx.query("update public.profiles set display_name = $2 where id = $1", [id, name]),
          ),
        ),
      );
    }
    // Refused by a check constraint (23514), whatever its name.
    assert.deepEqual(codes, ["23514", "23514"]);
  });

  test("a username /u/<username> can't find (capitals, spaces) is refused by the database", async () => {
    const id = await playerWith(db);
    const code = await errorCodeOf(
      asCaller(db, { as: "player", userId: id }, (tx) =>
        tx.query("update public.profiles set username = $2 where id = $1", [id, `Big Fan ${id.slice(0, 6)}`]),
      ),
    );
    assert.equal(code, "23514");
  });

  test("coins can't go below zero, even from the server", async () => {
    const id = await playerWith(db, { coins: 100 });
    const code = await errorCodeOf(db.query("update public.profiles set coins = coins - 101 where id = $1", [id]));
    assert.equal(code, "23514");
    assert.equal((await profileOf<{ coins: number }>(db, id, "coins"))?.coins, 100);
  });
});
