/**
 * public.games: who may save, read, change or remove a finished game, and the
 * table's checks on a saved row (db/schema/02-games.sql). The modes check
 * (games_mode_valid) is in savedModes.test.ts.
 *
 * Known gap (violations.md "CPU and mode game results come from the browser"):
 * a player inserts their own result. These tests pin what stays closed around it.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, insertGame, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("games/gameWrites", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  type Stored = { user_won: boolean; series_result: string; rating_change: number | null };
  const storedGame = (tx: Parameters<typeof readAsOwner>[0], id: string) =>
    readAsOwner<Stored>(tx, "select user_won, series_result, rating_change from public.games where id = $1", [id]);
  const gamesOf = (tx: Parameters<typeof readAsOwner>[0], userId: string) =>
    readAsOwner<{ id: string }>(tx, "select id from public.games where user_id = $1", [userId]);

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a signed-in player saves their own finished game and it is stored as sent", async () => {
    const me = await newPlayer(db);
    const stored = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      const id = await insertGame(tx, { user_id: me, series_result: "4-3", user_won: false });
      return storedGame(tx, id);
    });
    assert.deepEqual(stored, [{ user_won: false, series_result: "4-3", rating_change: null }]);
  });

  test("visitors and other players can read anyone's saved games (game history is public)", async () => {
    const owner = await newPlayer(db);
    const id = await insertGame(db, { user_id: owner });
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const rows = await asCaller(db, caller, (tx) => tx.query("select id from public.games where id = $1", [id]));
      assert.equal(rows.rows.length, 1, caller.as);
    }
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't save a game under another player's id: refused by row-level security, nothing stored", async () => {
    const [me, someoneElse] = [await newPlayer(db), await newPlayer(db)];
    const { error, stored } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
      error: await attempt(
        tx,
        `insert into public.games (user_id, category, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating,
         series_result, user_won) values ($1, 'modern-day', '[]', '[]', 99, 60, '4-0', true)`,
        [someoneElse],
      ),
      stored: await gamesOf(tx, someoneElse),
    }));
    assert.match(error ?? "", /row-level security/);
    assert.deepEqual(stored, []);
  });

  test("a visitor can't save a game: refused, nothing stored", async () => {
    const owner = await newPlayer(db);
    const { error, stored } = await asCaller(db, { as: "visitor" }, async (tx) => ({
      error: await attempt(
        tx,
        `insert into public.games (user_id, category, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating,
         series_result, user_won) values ($1, 'modern-day', '[]', '[]', 80, 78, '4-2', true)`,
        [owner],
      ),
      stored: await gamesOf(tx, owner),
    }));
    assert.match(error ?? "", /permission denied/);
    assert.deepEqual(stored, []);
  });

  test("a player can't turn their own saved loss into a win afterwards: the stored result is unchanged", async () => {
    const me = await newPlayer(db);
    const id = await insertGame(db, { user_id: me, series_result: "4-1", user_won: false });
    const stored = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(tx, "update public.games set user_won = true, series_result = '4-0' where id = $1", [id]);
      return storedGame(tx, id);
    });
    assert.deepEqual(stored, [{ user_won: false, series_result: "4-1", rating_change: null }]);
  });

  test("a player can't set the server's rating change on their saved game afterwards: it stays unrated", async () => {
    const me = await newPlayer(db);
    const id = await insertGame(db, { user_id: me });
    const stored = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(tx, "update public.games set rating_change = 400, rating_after = 1400 where id = $1", [id]);
      return storedGame(tx, id);
    });
    assert.equal(stored[0].rating_change, null);
  });

  test("a player can't delete a saved game, their own or anyone else's", async () => {
    const [me, someoneElse] = [await newPlayer(db), await newPlayer(db)];
    const mine = await insertGame(db, { user_id: me, user_won: false });
    const theirs = await insertGame(db, { user_id: someoneElse });
    const left = await asCaller(db, { as: "player", userId: me }, async (tx) => {
      await attempt(tx, "delete from public.games where id = $1", [mine]);
      await attempt(tx, "delete from public.games where id = $1", [theirs]);
      return readAsOwner<{ id: string }>(tx, "select id from public.games where id = any($1::uuid[])", [
        [mine, theirs],
      ]);
    });
    assert.equal(left.length, 2);
  });

  test(
    "a player can't save a new game with the server's rating columns already filled in",
    { todo: "violations.md: players can preset a game's rating columns" },
    async () => {
      const me = await newPlayer(db);
      const { error, stored } = await asCaller(db, { as: "player", userId: me }, async (tx) => ({
        error: await attempt(
          tx,
          `insert into public.games (user_id, category, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating,
           series_result, user_won, cpu_tier, cpu_rating, rating_change, rating_after)
         values ($1, 'modern-day', '[]', '[]', 80, 78, '4-2', true, 'legend', 1800, 400, 1400)`,
          [me],
        ),
        stored: await readAsOwner<{ rating_change: number | null }>(
          tx,
          "select rating_change from public.games where user_id = $1",
          [me],
        ),
      }));
      // Either refused outright, or stored without the server's columns.
      assert.ok(error !== null || stored.every((g) => g.rating_change === null), "the preset rating change was stored");
    },
  );

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a series result that isn't '<wins>-<wins>' in digits is refused by games_series_result_format", async () => {
    const me = await newPlayer(db);
    for (const result of ["four-two", "4–2", "4-", "", "4-2 OT"]) {
      const error = await asCaller(db, { as: "player", userId: me }, (tx) =>
        attempt(
          tx,
          `insert into public.games (user_id, category, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating,
           series_result, user_won) values ($1, 'modern-day', '[]', '[]', 80, 78, $2, true)`,
          [me, result],
        ),
      );
      assert.match(error ?? "", /games_series_result_format/, JSON.stringify(result));
    }
  });

  test("a recap source other than 'ai' or 'template' is refused by games_recap_source_valid", async () => {
    const me = await newPlayer(db);
    const error = await asCaller(db, { as: "player", userId: me }, (tx) =>
      attempt(
        tx,
        `insert into public.games (user_id, category, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating,
         series_result, user_won, recap_source) values ($1, 'modern-day', '[]', '[]', 80, 78, '4-2', true, 'human')`,
        [me],
      ),
    );
    assert.match(error ?? "", /games_recap_source_valid/);
  });

  test("a game with no user roster, no CPU roster or no winner is refused (not-null)", async () => {
    const me = await newPlayer(db);
    const full: Record<string, string> = { user_roster: "'[]'", cpu_roster: "'[]'", user_won: "true" };
    for (const missing of Object.keys(full)) {
      const cols = Object.keys(full).filter((c) => c !== missing);
      const error = await asCaller(db, { as: "player", userId: me }, (tx) =>
        attempt(
          tx,
          `insert into public.games (user_id, category, user_avg_rating, cpu_avg_rating, series_result, ${cols.join(", ")})
         values ($1, 'modern-day', 80, 78, '4-2', ${cols.map((c) => full[c]).join(", ")})`,
          [me],
        ),
      );
      assert.match(error ?? "", new RegExp(`null value in column "${missing}"`), missing);
    }
  });
});
