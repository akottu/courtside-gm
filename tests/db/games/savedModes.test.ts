/**
 * public.games' mode check (games_mode_valid): every mode the code saves a game
 * under is accepted, and anything else is refused.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { PGlite } from "@electric-sql/pglite";
import type { GameMode } from "@/domain/modes/modeRecord";
import { PUZZLE_RATED_MODES, SOLO_RATED_MODES, RATING_BOARDS } from "@/domain/modes/modes";
import { asCaller, newPlayer, schemaDb } from "../../helpers/db";

// One describe per file, so its before/after open and close its database around
// its own tests when files share a process (npm test), not all at once.
describe("games/savedModes", () => {
  /**
   * Every mode src/domain/modes/modeRecord.ts can save. Typed as a record of
   * GameMode, so adding a mode to the type without listing it here fails tsc.
   */
  const MODE_RECORD_MODES: Record<GameMode, true> = {
    blacktop: true,
    "full-gm": true,
    gauntlet: true,
    "playoff-run": true,
    cinderella: true,
    survivor: true,
    mystery: true,
    deficit: true,
    nomination: true,
    "sunk-cost": true,
    xfactor: true,
    "second-price": true,
    "open-book": true,
    "give-and-take": true,
    "locker-room": true,
    "luxury-tax": true,
    steal: true,
    "bidding-war": true,
    "sealed-list": true,
    "package-deal": true,
    "falling-price": true,
    downhill: true,
    "one-man-show": true,
    "snake-draft": true,
    mulligan: true,
    "cut-and-choose": true,
    "stock-market": true,
    "franchise-tag": true,
    "pick-auction": true,
  };
  /** Standard games are saved by how they were played (src/domain/gameRecord.ts). */
  const STANDARD_SAVES = ["cpu", "pvp_async", "pvp_live"];
  /**
   * Every rated board but Standard, the puzzles and the solo ratings is saved
   * under its own id. A puzzle is never a game: its attempts go to
   * puzzle_attempts (db/schema/03-ratings.sql). The solo ratings are kept
   * under other names: solo Gauntlet's rounds are 'gauntlet' games, Beat the
   * Number's tries are beat_number_results and Rescue Job's rescue_job_results.
   */
  const PUZZLES: string[] = [...PUZZLE_RATED_MODES, ...SOLO_RATED_MODES].map((m) => m.id);
  const RATED = RATING_BOARDS.map((b) => b.id).filter((id) => id !== "standard" && !PUZZLES.includes(id));

  const SAVED_MODES = Array.from(new Set([...STANDARD_SAVES, ...Object.keys(MODE_RECORD_MODES), ...RATED]));

  let db: PGlite;
  before(async () => {
    db = await schemaDb();
  });
  // Close it, or a run filtered to some tests can stay open after they finish.
  after(() => db.close());

  /** The server saves one finished game under `mode` (POST /api/games). Resolves to the error, or null. */
  async function saveGame(mode: string): Promise<string | null> {
    const userId = await newPlayer(db);
    return asCaller(db, { as: "server" }, async (tx) => {
      try {
        await tx.query(
          `insert into public.games
           (user_id, mode, category, user_roster, cpu_roster, user_avg_rating, cpu_avg_rating, series_result, user_won)
         values ($1, $2, 'modern-day', '[]', '[]', 80, 78, '4-2', true)`,
          [userId, mode],
        );
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    });
  }

  test("a game can be saved under every mode the code saves", async () => {
    for (const mode of SAVED_MODES) assert.equal(await saveGame(mode), null, mode);
  });

  test("a game saved under an unknown mode is refused by games_mode_valid", async () => {
    assert.match((await saveGame("no-such-mode")) ?? "", /games_mode_valid/);
  });

  test("a game saved as 'standard' is refused: Standard games are saved by how they were played", async () => {
    assert.match((await saveGame("standard")) ?? "", /games_mode_valid/);
  });

  test("a game saved under a mode id in the wrong case or empty is refused", async () => {
    for (const mode of ["BLACKTOP", ""]) assert.match((await saveGame(mode)) ?? "", /games_mode_valid/, mode);
  });
});
