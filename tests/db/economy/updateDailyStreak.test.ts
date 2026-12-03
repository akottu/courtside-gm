/**
 * Action: the server counts today toward a player's streak with
 * update_daily_streak(p_user_id) (src/server/rewards.ts, after a game is saved).
 *
 * db/schema/07-economy.sql: "today" is the Eastern date of now(). Last counted
 * yesterday → streak + 1; today → nothing changes (is_new_day false); earlier or
 * never → streak 1. best_streak only rises. Run only by service_role.
 *
 * The clock is frozen: PGlite's now() reads JavaScript's Date, so
 * mock.timers sets the database's time too. 03:30 UTC on 10 March is still
 * 9 March in New York, so these tests also fail if the day were taken in UTC.
 */
import { after, before, describe, mock, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asCaller, schemaDb, type Caller } from "../../helpers/db";
import { PERMISSION_DENIED, playerWith, privilegeByRole, profileOf } from "../../helpers/dbTrust/profilesEconomy";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("economy/updateDailyStreak", () => {
  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** The frozen moment: 2026-03-10 03:30 UTC, which is 2026-03-09 23:30 in New York. */
  const NOW = "2026-03-10T03:30:00Z";
  const TODAY_ET = "2026-03-09";
  const YESTERDAY_ET = "2026-03-08";

  type Streak = { streak: number; is_new_day: boolean; best: number | null };
  type Stored = { streak_count: number; streak_last_date: string | null; best_streak: number };

  /**
   * The action: update_daily_streak(id) as `caller` at NOW. Returns what it
   * returned and the profile's streak columns read in the same transaction.
   */
  async function countToday(caller: Caller, id: string): Promise<{ returned: Streak; stored: Stored | undefined }> {
    mock.timers.enable({ apis: ["Date"], now: new Date(NOW) });
    try {
      return await asCaller(db, caller, async (tx) => {
        const r = await tx.query<Streak>("select streak, is_new_day, best from public.update_daily_streak($1)", [id]);
        const stored = await profileOf<Stored>(tx, id, "streak_count, streak_last_date::text, best_streak");
        return { returned: r.rows[0], stored };
      });
    } finally {
      mock.timers.reset();
    }
  }

  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a first-ever visit starts a streak of 1 dated today (Eastern)", async () => {
    const id = await playerWith(db);
    assert.deepEqual(await countToday({ as: "server" }, id), {
      returned: { streak: 1, is_new_day: true, best: 1 },
      stored: { streak_count: 1, streak_last_date: TODAY_ET, best_streak: 1 },
    });
  });

  test("a visit the Eastern day after the last one adds 1 and raises the best", async () => {
    const id = await playerWith(db, { streak_count: 4, streak_last_date: YESTERDAY_ET, best_streak: 4 });
    assert.deepEqual(await countToday({ as: "server" }, id), {
      returned: { streak: 5, is_new_day: true, best: 5 },
      stored: { streak_count: 5, streak_last_date: TODAY_ET, best_streak: 5 },
    });
  });

  test("continuing a streak shorter than the best keeps the best", async () => {
    const id = await playerWith(db, { streak_count: 2, streak_last_date: YESTERDAY_ET, best_streak: 7 });
    assert.deepEqual(await countToday({ as: "server" }, id), {
      returned: { streak: 3, is_new_day: true, best: 7 },
      stored: { streak_count: 3, streak_last_date: TODAY_ET, best_streak: 7 },
    });
  });

  // ── Sad path: allowed input, not allowed action ──────────────────────────────

  test("a second visit on the same Eastern day changes nothing", async () => {
    const id = await playerWith(db, { streak_count: 3, streak_last_date: TODAY_ET, best_streak: 5 });
    assert.deepEqual(await countToday({ as: "server" }, id), {
      returned: { streak: 3, is_new_day: false, best: 5 },
      stored: { streak_count: 3, streak_last_date: TODAY_ET, best_streak: 5 },
    });
  });

  test("after a missed day the streak restarts at 1 and the best is kept", async () => {
    const id = await playerWith(db, { streak_count: 6, streak_last_date: "2026-03-07", best_streak: 6 });
    assert.deepEqual(await countToday({ as: "server" }, id), {
      returned: { streak: 1, is_new_day: true, best: 6 },
      stored: { streak_count: 1, streak_last_date: TODAY_ET, best_streak: 6 },
    });
  });

  test("visitors and players have no permission to run update_daily_streak; the server has", async () => {
    assert.deepEqual(await privilegeByRole(db, "function", "public.update_daily_streak(uuid)", "execute"), {
      anon: false,
      authenticated: false,
      service_role: true,
    });
  });

  test("a signed-in player calling update_daily_streak( for themselves is refused", async () => {
    const me = await playerWith(db, { streak_count: 6, streak_last_date: "2026-03-07", best_streak: 6 });
    await assert.rejects(countToday({ as: "player", userId: me }, me), PERMISSION_DENIED);
  });

  test("a signed-out visitor calling update_daily_streak( is refused", async () => {
    const id = await playerWith(db);
    await assert.rejects(countToday({ as: "visitor" }, id), PERMISSION_DENIED);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an id with no profile creates none and changes no one else's streak", async () => {
    const ghost = randomUUID();
    const bystander = await playerWith(db, { streak_count: 3, streak_last_date: YESTERDAY_ET, best_streak: 3 });
    mock.timers.enable({ apis: ["Date"], now: new Date(NOW) });
    try {
      const rows = await asCaller(db, { as: "server" }, async (tx) => {
        await tx.query("select * from public.update_daily_streak($1)", [ghost]);
        return [
          await profileOf(tx, ghost, "id"),
          await profileOf<Stored>(tx, bystander, "streak_count, streak_last_date::text, best_streak"),
        ];
      });
      assert.deepEqual(rows, [undefined, { streak_count: 3, streak_last_date: YESTERDAY_ET, best_streak: 3 }]);
    } finally {
      mock.timers.reset();
    }
  });

  test("a last-counted date after today (Eastern) is left alone", async () => {
    // 2026-03-10 is the UTC date at NOW but tomorrow in New York.
    const id = await playerWith(db, { streak_count: 2, streak_last_date: "2026-03-10", best_streak: 2 });
    assert.deepEqual(await countToday({ as: "server" }, id), {
      returned: { streak: 2, is_new_day: false, best: 2 },
      stored: { streak_count: 2, streak_last_date: "2026-03-10", best_streak: 2 },
    });
  });
});
