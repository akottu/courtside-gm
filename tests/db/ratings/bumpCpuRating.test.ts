/**
 * bump_cpu_rating(p_mode, p_tier, p_change, p_won) (db/schema/03-ratings.sql):
 * the server moves a CPU level's rating in one statement after a rated game
 * (src/server/cpuRating.ts). Server only. It only updates: the levels' starting
 * rows come from db/seed, so an unknown level is left alone.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, cpuLevel, executeGrants, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/bumpCpuRating", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const bump = async (tx: Transaction, mode: string | null, tier: string, change: number | null, won: boolean) =>
    (
      await tx.query<{ r: number | null }>("select public.bump_cpu_rating($1, $2, $3, $4) as r", [
        mode,
        tier,
        change,
        won,
      ])
    ).rows[0].r;
  type Stored = { tier: string; rating: number; wins: number; losses: number };
  const stored = (tx: Transaction, mode: string) =>
    readAsOwner<Stored>(tx, "select tier, rating, wins, losses from public.cpu_ratings where mode = $1 order by tier", [
      mode,
    ]);

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a CPU level's win adds the change and one win to that level only, and returns the new rating", async () => {
    const mode = await cpuLevel(db, "legend", 1600, 10, 4);
    await db.query("insert into public.cpu_ratings (mode, tier, rating) values ($1, 'rookie', 800)", [mode]);
    const { after, rows } = await asCaller(db, { as: "server" }, async (tx) => ({
      after: await bump(tx, mode, "legend", 9, true),
      rows: await stored(tx, mode),
    }));
    assert.equal(after, 1609);
    assert.deepEqual(rows, [
      { tier: "legend", rating: 1609, wins: 11, losses: 4 },
      { tier: "rookie", rating: 800, wins: 0, losses: 0 },
    ]);
  });

  test("a CPU level's loss adds the negative change and one loss", async () => {
    const mode = await cpuLevel(db, "pro", 1100, 2, 2);
    const rows = await asCaller(db, { as: "server" }, async (tx) => {
      await bump(tx, mode, "pro", -11, false);
      return stored(tx, mode);
    });
    assert.deepEqual(rows, [{ tier: "pro", rating: 1089, wins: 2, losses: 3 }]);
  });

  // ── Sad path: not allowed, or no such level ──────────────────────────────────

  test("visitors and players have no permission to run bump_cpu_rating", async () => {
    assert.deepEqual(await executeGrants(db, "public.bump_cpu_rating(text, text, integer, boolean)"), {
      anon: false,
      authenticated: false,
    });
  });

  test("a player calling bump_cpu_rating is refused and the level's rating is unchanged", async () => {
    const mode = await cpuLevel(db, "legend", 1600);
    for (const caller of [{ as: "player" as const, userId: await newPlayer(db) }, { as: "visitor" as const }]) {
      const { error, rows } = await asCaller(db, caller, async (tx) => ({
        error: await attempt(tx, "select public.bump_cpu_rating($1, 'legend', -900, false)", [mode]),
        rows: await stored(tx, mode),
      }));
      assert.match(error ?? "", /permission denied for function bump_cpu_rating/, caller.as);
      assert.deepEqual(rows, [{ tier: "legend", rating: 1600, wins: 0, losses: 0 }], caller.as);
    }
  });

  test("a level with no starting row isn't created: the call returns null and stores nothing", async () => {
    const mode = await cpuLevel(db, "legend", 1600);
    const { after, rows } = await asCaller(db, { as: "server" }, async (tx) => ({
      after: await bump(tx, mode, "goat", 25, true),
      rows: await stored(tx, mode),
    }));
    assert.equal(after, null);
    assert.deepEqual(rows, [{ tier: "legend", rating: 1600, wins: 0, losses: 0 }]);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("no change is refused and the level's rating is unchanged", async () => {
    const mode = await cpuLevel(db, "legend", 1600);
    const { error, rows } = await asCaller(db, { as: "server" }, async (tx) => ({
      error: await attempt(tx, "select public.bump_cpu_rating($1, 'legend', null, true)", [mode]),
      rows: await stored(tx, mode),
    }));
    assert.match(error ?? "", /null value in column "rating"/);
    assert.deepEqual(rows, [{ tier: "legend", rating: 1600, wins: 0, losses: 0 }]);
  });

  test("no mode matches no level: returns null and changes nothing", async () => {
    const mode = await cpuLevel(db, "legend", 1600);
    const { after, rows } = await asCaller(db, { as: "server" }, async (tx) => ({
      after: await bump(tx, null, "legend", 25, true),
      rows: await stored(tx, mode),
    }));
    assert.equal(after, null);
    assert.deepEqual(rows, [{ tier: "legend", rating: 1600, wins: 0, losses: 0 }]);
  });
});
