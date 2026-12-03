/**
 * get_challenge_leaderboard(p_week, p_limit) (db/schema/02-games.sql): each
 * player's best run of the weekly challenge, best first. Visitors and players
 * read it from the browser (src/data/gameRecords.ts); the daily email and the
 * leaderboard alert read it on the server. Each test builds its players and
 * games inside its own transaction, under a week id only it uses.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import {
  asOwner,
  executeGrants,
  insertGame,
  manyPlayersWithOneWin,
  type GameRow,
} from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("games/getChallengeLeaderboard", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  type Row = {
    user_id: string;
    series_result: string;
    margin: number;
    attempts: number;
    tries_to_best: number;
  };
  const standings = async (tx: Transaction, week: string | null, limit: number | null = 50) =>
    (await tx.query<Row>("select * from public.get_challenge_leaderboard($1, $2)", [week, limit])).rows;

  const at = (minute: number) => new Date(Date.UTC(2026, 10, 30, 12, minute)).toISOString();

  /** A player and their runs (as the owner, rolled back with the test). Returns the player's id. */
  const playerWithRuns = (tx: Transaction, runs: Omit<GameRow, "user_id">[]) =>
    asOwner(tx, async () => {
      const id = await newPlayer(tx);
      for (const run of runs) await insertGame(tx, { ...run, user_id: id });
      return id;
    });

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a visitor sees each player's best run of the week, biggest margin first, with attempts and tries to it", async () => {
    const week = `w-${randomUUID()}`;
    const { sweeper, grinder, otherWeek, rows } = await asCaller(db, { as: "visitor" }, async (tx) => {
      const grinder = await playerWithRuns(tx, [
        { challenge_week: week, series_result: "4-2", user_won: false, played_at: at(1) },
        { challenge_week: week, series_result: "4-1", user_won: true, played_at: at(2) },
        { challenge_week: week, series_result: "4-3", user_won: true, played_at: at(3) },
      ]);
      const sweeper = await playerWithRuns(tx, [{ challenge_week: week, series_result: "4-0", played_at: at(5) }]);
      const otherWeek = await playerWithRuns(tx, [{ challenge_week: `w-${randomUUID()}`, series_result: "4-0" }]);
      return { sweeper, grinder, otherWeek, rows: await standings(tx, week) };
    });
    assert.deepEqual(
      rows.map((r) => ({
        user: r.user_id,
        result: r.series_result,
        margin: r.margin,
        attempts: r.attempts,
        tries: r.tries_to_best,
      })),
      [
        { user: sweeper, result: "4-0", margin: 4, attempts: 1, tries: 1 },
        { user: grinder, result: "4-1", margin: 3, attempts: 3, tries: 2 },
      ],
    );
    assert.ok(!rows.some((r) => r.user_id === otherWeek));
  });

  test("a lost run counts as a negative margin, below any win", async () => {
    const week = `w-${randomUUID()}`;
    const { loser, winner, rows } = await asCaller(db, { as: "visitor" }, async (tx) => {
      const loser = await playerWithRuns(tx, [{ challenge_week: week, series_result: "4-0", user_won: false }]);
      const winner = await playerWithRuns(tx, [{ challenge_week: week, series_result: "4-3", user_won: true }]);
      return { loser, winner, rows: await standings(tx, week) };
    });
    assert.deepEqual(
      rows.map((r) => [r.user_id, r.margin]),
      [
        [winner, 1],
        [loser, -4],
      ],
    );
  });

  test("equal margins are ordered by the stronger team", async () => {
    const week = `w-${randomUUID()}`;
    const { weak, strong, rows } = await asCaller(db, { as: "visitor" }, async (tx) => {
      const weak = await playerWithRuns(tx, [{ challenge_week: week, series_result: "4-1", user_avg_rating: 70 }]);
      const strong = await playerWithRuns(tx, [{ challenge_week: week, series_result: "4-1", user_avg_rating: 90 }]);
      return { weak, strong, rows: await standings(tx, week) };
    });
    assert.deepEqual(
      rows.map((r) => r.user_id),
      [strong, weak],
    );
  });

  test("a standings row carries only public fields", async () => {
    const week = `w-${randomUUID()}`;
    const cols = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => {
      await playerWithRuns(tx, [{ challenge_week: week }]);
      return Object.keys((await standings(tx, week))[0]).sort();
    });
    assert.deepEqual(cols, [
      "attempts",
      "avatar_url",
      "cpu_rating",
      "display_name",
      "gm_title",
      "margin",
      "played_at",
      "series_result",
      "team_rating",
      "tries_to_best",
      "user_id",
      "user_won",
    ]);
  });

  test("visitors and players may run get_challenge_leaderboard (granted by design)", async () => {
    assert.deepEqual(await executeGrants(db, "public.get_challenge_leaderboard(text, integer)"), {
      anon: true,
      authenticated: true,
    });
  });

  // ── Sad path: allowed input, nothing to show ─────────────────────────────────

  test("games outside the weekly challenge never appear on a week's standings", async () => {
    const week = `w-${randomUUID()}`;
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      await playerWithRuns(tx, [{ challenge_week: null, series_result: "4-0" }]);
      return standings(tx, week);
    });
    assert.deepEqual(rows, []);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("no week gives empty standings, even with unweekly games saved", async () => {
    const rows = await asCaller(db, { as: "visitor" }, async (tx) => {
      await playerWithRuns(tx, [{ challenge_week: null }]);
      return standings(tx, null);
    });
    assert.deepEqual(rows, []);
  });

  test("a limit of 0 or below still returns one row; no limit falls back to 50", async () => {
    const week = `w-${randomUUID()}`;
    const counts = await asCaller(db, { as: "visitor" }, async (tx) => {
      await asOwner(tx, () => manyPlayersWithOneWin(tx, 51, { challenge_week: week }));
      return {
        zero: (await standings(tx, week, 0)).length,
        negative: (await standings(tx, week, -1)).length,
        none: (await standings(tx, week, null)).length,
      };
    });
    assert.deepEqual(counts, { zero: 1, negative: 1, none: 50 });
  });

  test("a limit over 200 is capped at 200 rows", async () => {
    const week = `w-${randomUUID()}`;
    const n = await asCaller(db, { as: "visitor" }, async (tx) => {
      await asOwner(tx, () => manyPlayersWithOneWin(tx, 201, { challenge_week: week }));
      return (await standings(tx, week, 100000)).length;
    });
    assert.equal(n, 200);
  });
});
