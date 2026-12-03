/**
 * get_player_title_stats(p_user_id) (db/schema/02-games.sql): the numbers the
 * server sends to the AI for a GM title (src/server/gmTitles.ts). Server only:
 * it takes any player's id, so browsers must not be able to run it.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { asOwner, attempt, executeGrants, insertGame } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("games/getPlayerTitleStats", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const stats = async (tx: Transaction, userId: string | null) =>
    (await tx.query<Record<string, unknown>>("select * from public.get_player_title_stats($1)", [userId])).rows;

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("the server gets a player's record, sweeps, comebacks, heartbreakers, favourite pool and best and worst winning teams", async () => {
    const rows = await asCaller(db, { as: "server" }, async (tx) => {
      const id = await asOwner(tx, async () => {
        const id = await newPlayer(tx, "Title Seeker");
        await insertGame(tx, {
          user_id: id,
          series_result: "4-0",
          user_won: true,
          user_avg_rating: 90,
          category: "90s",
        });
        await insertGame(tx, {
          user_id: id,
          series_result: "4-3",
          user_won: true,
          user_avg_rating: 70,
          category: "90s",
        });
        await insertGame(tx, { user_id: id, series_result: "4-3", user_won: false, user_avg_rating: 60 });
        await insertGame(tx, { user_id: id, series_result: "4-3", user_won: false, user_avg_rating: 75 });
        await insertGame(tx, {
          user_id: id,
          series_result: "4-0",
          user_won: false,
          user_avg_rating: 65,
          category: "90s",
        });
        // Another player's games never count.
        await insertGame(tx, { user_id: await newPlayer(tx), series_result: "4-0", user_won: true });
        return id;
      });
      return stats(tx, id);
    });
    assert.deepEqual(rows, [
      {
        display_name: "Title S.",
        games: 5,
        wins: 2,
        losses: 3,
        avg_rating: "72.0",
        sweeps: 1,
        comebacks: 1,
        heartbreakers: 2,
        fav_pool: "90s",
        best_team: "90.00",
        worst_winning_team: "70.00",
      },
    ]);
  });

  test("a player with no games gets one row of zeros (not nothing)", async () => {
    const rows = await asCaller(db, { as: "server" }, async (tx) => stats(tx, await asOwner(tx, () => newPlayer(tx))));
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].games, rows[0].wins, rows[0].fav_pool], [0, 0, null]);
  });

  // ── Sad path: not allowed ─────────────────────────────────────────────────────

  test("visitors and players have no permission to run get_player_title_stats", async () => {
    assert.deepEqual(await executeGrants(db, "public.get_player_title_stats(uuid)"), {
      anon: false,
      authenticated: false,
    });
  });

  test("a player asking for another player's title stats is refused (permission denied)", async () => {
    const someoneElse = await newPlayer(db);
    await insertGame(db, { user_id: someoneElse });
    for (const caller of [{ as: "player" as const, userId: await newPlayer(db) }, { as: "visitor" as const }]) {
      const error = await asCaller(db, caller, (tx) =>
        attempt(tx, "select * from public.get_player_title_stats($1)", [someoneElse]),
      );
      assert.match(error ?? "", /permission denied for function get_player_title_stats/, caller.as);
    }
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an unknown player id or no id gives no rows", async () => {
    const rows = await asCaller(db, { as: "server" }, async (tx) => [
      ...(await stats(tx, randomUUID())),
      ...(await stats(tx, null)),
    ]);
    assert.deepEqual(rows, []);
  });

  test("an id that isn't a uuid is refused", async () => {
    const error = await asCaller(db, { as: "server" }, (tx) =>
      attempt(tx, "select * from public.get_player_title_stats($1)", ["not-a-uuid"]),
    );
    assert.match(error ?? "", /invalid input syntax for type uuid/);
  });
});
