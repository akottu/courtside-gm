/**
 * public.cpu_ratings (db/schema/03-ratings.sql): each CPU level's rating per
 * mode. Everyone reads it (the levels' ratings are shown when picking one);
 * only the server writes it, through bump_cpu_rating() (bumpCpuRating.test.ts).
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";
import { attempt, cpuLevel, readAsOwner } from "../../helpers/dbTrust/gamesRatingsFranchise";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("ratings/cpuRatings", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  const storedLevels = (tx: Transaction, mode: string) =>
    readAsOwner<{ tier: string; rating: number }>(
      tx,
      "select tier, rating from public.cpu_ratings where mode = $1 order by tier",
      [mode],
    );

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("visitors and players can read the CPU levels' ratings", async () => {
    const mode = await cpuLevel(db, "legend", 1650);
    for (const caller of [{ as: "visitor" as const }, { as: "player" as const, userId: await newPlayer(db) }]) {
      const r = await asCaller(db, caller, (tx) =>
        tx.query("select tier, rating from public.cpu_ratings where mode = $1", [mode]),
      );
      assert.deepEqual(r.rows, [{ tier: "legend", rating: 1650 }], caller.as);
    }
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a player can't lower a CPU level's rating (to farm it): it is unchanged", async () => {
    const mode = await cpuLevel(db, "legend", 1650);
    const stored = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => {
      await attempt(tx, "update public.cpu_ratings set rating = 100 where mode = $1", [mode]);
      return storedLevels(tx, mode);
    });
    assert.deepEqual(stored, [{ tier: "legend", rating: 1650 }]);
  });

  test("a player can't add or remove a CPU level", async () => {
    const mode = await cpuLevel(db, "legend", 1650);
    const { insertError, stored } = await asCaller(db, { as: "player", userId: await newPlayer(db) }, async (tx) => {
      const insertError = await attempt(
        tx,
        "insert into public.cpu_ratings (mode, tier, rating) values ($1, 'rookie', 3000)",
        [mode],
      );
      await attempt(tx, "delete from public.cpu_ratings where mode = $1", [mode]);
      return { insertError, stored: await storedLevels(tx, mode) };
    });
    assert.match(insertError ?? "", /permission denied/);
    assert.deepEqual(stored, [{ tier: "legend", rating: 1650 }]);
  });

  test("a visitor can't change a CPU level's rating", async () => {
    const mode = await cpuLevel(db, "rookie", 800);
    const stored = await asCaller(db, { as: "visitor" }, async (tx) => {
      await attempt(tx, "update public.cpu_ratings set rating = 5000 where mode = $1", [mode]);
      return storedLevels(tx, mode);
    });
    assert.deepEqual(stored, [{ tier: "rookie", rating: 800 }]);
  });

  // Invalid input: n/a. The browser writes nothing here; the server's writes go
  // through bump_cpu_rating(), whose bad arguments are in bumpCpuRating.test.ts.
});
