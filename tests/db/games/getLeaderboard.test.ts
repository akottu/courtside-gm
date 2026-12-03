/**
 * get_leaderboard(p_min_games, p_limit) (db/schema/02-games.sql): the classic
 * board, net wins against the CPU. Visitors and players call it from the
 * browser (src/data/gameRecords.ts fetchLeaderboard). Each test builds its
 * players and games inside its own transaction, so the board holds only them.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import {
  asOwner,
  executeGrants,
  insertRecord,
  manyPlayersWithOneWin,
} from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("games/getLeaderboard", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  type Row = { user_id: string; display_name: string; games_played: string; wins: string; losses: string };
  const board = async (tx: Transaction, minGames: number | null, limit: number | null) =>
    (await tx.query<Row>("select * from public.get_leaderboard($1, $2)", [minGames, limit])).rows;

  /** Players with the given CPU records (wins, losses), made as the owner. Returns their ids in order. */
  const playersWith = (tx: Transaction, records: [number, number][]) =>
    asOwner(tx, async () => {
      const ids: string[] = [];
      for (const [w, l] of records) {
        const id = await newPlayer(tx, "Board GM");
        await insertRecord(tx, id, w, l);
        ids.push(id);
      }
      return ids;
    });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor gets the board ordered by net wins, then win %, counting only Standard CPU games", async () => {
    const { ids, rows, blacktopOnly } = await asCaller(db, { as: "visitor" }, async (tx) => {
      // net 4 at 83%, net 4 at 75%, net 3
      const ids = await playersWith(tx, [
        [6, 2],
        [3, 0],
        [5, 1],
      ]);
      const blacktopOnly = await asOwner(tx, async () => {
        const id = await newPlayer(tx);
        await insertRecord(tx, id, 9, 0, { mode: "blacktop" });
        return id;
      });
      return { ids, rows: await board(tx, 1, 10), blacktopOnly };
    });
    assert.deepEqual(
      rows.map((r) => r.user_id),
      [ids[2], ids[0], ids[1]],
    );
    assert.ok(!rows.some((r) => r.user_id === blacktopOnly), "a Blacktop-only player is on the Standard board");
    const top = rows[0] as unknown as Record<string, unknown>;
    assert.deepEqual(
      { games: top.games_played, wins: top.wins, losses: top.losses, pct: top.win_pct, net: top.net_wins },
      { games: 6, wins: 5, losses: 1, pct: "83.3", net: 4 },
    );
  });

  test("a board row carries only public fields (no coins, email or settings)", async () => {
    const cols = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => {
      await playersWith(tx, [[1, 0]]);
      return Object.keys((await board(tx, 1, 10))[0]).sort();
    });
    assert.deepEqual(cols, [
      "avatar_url",
      "avg_team_rating",
      "display_name",
      "games_played",
      "gm_title",
      "losses",
      "net_wins",
      "user_id",
      "win_pct",
      "wins",
    ]);
  });

  test("visitors and players may run get_leaderboard (granted by design)", async () => {
    assert.deepEqual(await executeGrants(db, "public.get_leaderboard(integer, integer)"), {
      anon: true,
      authenticated: true,
    });
  });

  // ── Sad path: allowed input, not allowed (not enough games) ─────────────────

  test("a player with fewer games than the minimum is left off the board", async () => {
    const { ids, rows } = await asCaller(db, { as: "visitor" }, async (tx) => {
      const ids = await playersWith(tx, [
        [4, 0],
        [2, 1],
      ]);
      return { ids, rows: await board(tx, 4, 10) };
    });
    assert.deepEqual(
      rows.map((r) => r.user_id),
      [ids[0]],
    );
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a limit of 0 or below still returns one row", async () => {
    for (const limit of [0, -5]) {
      const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
        await playersWith(tx, [
          [2, 0],
          [1, 0],
        ]);
        return board(tx, 1, limit);
      });
      assert.equal(rows.length, 1, `limit ${limit}`);
    }
  });

  test("a limit over 100 is capped at 100 rows", async () => {
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      await asOwner(tx, () => manyPlayersWithOneWin(tx, 101));
      return board(tx, 1, 100000);
    });
    assert.equal(rows.length, 100);
  });

  test("no minimum and no limit fall back to 5 games and 10 rows", async () => {
    const { ids, rows } = await asCaller(db, { as: "visitor" }, async (tx) => {
      // 4-0 has the best net wins of anyone here, so only the 5-game minimum keeps it off.
      const ids = await playersWith(tx, [...Array.from({ length: 11 }, () => [3, 2] as [number, number]), [4, 0]]);
      return { ids, rows: await board(tx, null, null) };
    });
    assert.equal(rows.length, 10);
    assert.ok(!rows.some((r) => r.user_id === ids[11]), "a 4-game player made a 5-game board");
  });
});
