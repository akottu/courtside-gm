/**
 * Action: a signed-in player claims the rewards for an alternative-mode game
 * they just saved (POST /api/games/rewards, { gameId, flow: "mode" }): game
 * coins once, through the coin_awards ledger and its daily cap (saying when the
 * cap held some back), and the daily streak. Runs against the local Supabase stack: real sign-in, real database,
 * the real route.
 *
 * Uses the real clock (the streak's "today" is the database's): games are
 * saved just now, and "today" is read with currentDay() at the time of the test.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { currentDay } from "@/domain/progression/missions";
import { RATING_PAY_SOURCE } from "@/domain/progression/ratingPay";
import { DAILY_COIN_CAP } from "@/server/rewards";
import { errorOf, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { awardsOf, insertAward, playerWithProfile, profileOf, savedGame } from "../../helpers/economyApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/games/rewards/route"));
});

const claim = (body: unknown, player?: TestPlayer | null) => POST(post("/api/games/rewards", body, player));

/** The day before an Eastern day ("2026-12-02" → "2026-12-01"). */
function dayBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** Ending state: coins and streak, as stored. */
const wallet = (player: TestPlayer) =>
  profileOf<{ coins: number; streak_count: number; streak_last_date: string | null }>(
    player.id,
    "coins, streak_count, streak_last_date",
  );

describe("rewards for a mode game", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a won mode game pays the win coins once, through the ledger, and starts the daily streak", async () => {
    const player = await playerWithProfile({ coins: 200 });
    const gameId = await savedGame(player.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    const res = await claim({ gameId, flow: "mode" }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      total: COINS.CPU_WIN,
      breakdown: [{ label: "Win", amount: COINS.CPU_WIN }],
      rating: null,
      capped: false,
    });
    assert.deepEqual(await awardsOf(player.id), [{ source: "game", ref: gameId, amount: COINS.CPU_WIN }]);
    assert.deepEqual(await wallet(player), {
      coins: 200 + COINS.CPU_WIN,
      streak_count: 1,
      streak_last_date: currentDay(),
    });
  });

  test("a 4-0 sweep adds the sweep bonus; a lost game pays the loss coins", async () => {
    const sweeper = await playerWithProfile({ coins: 0 });
    const loser = await playerWithProfile({ coins: 0 });
    const sweep = await savedGame(sweeper.id, { mode: "mystery", won: true, seriesResult: "4-0" });
    const loss = await savedGame(loser.id, { mode: "mystery", won: false, seriesResult: "4-1" });
    assert.equal((await claim({ gameId: sweep, flow: "mode" }, sweeper)).status, 200);
    assert.equal((await claim({ gameId: loss, flow: "mode" }, loser)).status, 200);
    assert.equal((await wallet(sweeper)).coins, COINS.CPU_WIN + COINS.SWEEP_BONUS);
    assert.equal((await wallet(loser)).coins, COINS.CPU_LOSS);
  });

  test("a mode game keeps a streak going but pays no streak or mission coins", async () => {
    const player = await playerWithProfile({ coins: 0, streak_count: 3, streak_last_date: dayBefore(currentDay()) });
    const gameId = await savedGame(player.id, { mode: "deficit", won: true, seriesResult: "4-2" });
    assert.equal((await claim({ gameId, flow: "mode" }, player)).status, 200);
    assert.deepEqual(await awardsOf(player.id), [{ source: "game", ref: gameId, amount: COINS.CPU_WIN }]);
    assert.deepEqual(await wallet(player), { coins: COINS.CPU_WIN, streak_count: 4, streak_last_date: currentDay() });
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("claiming the same game again pays nothing more", async () => {
    const player = await playerWithProfile({ coins: 500 });
    const gameId = await savedGame(player.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    await insertAward(player.id, { source: "game", ref: gameId, amount: COINS.CPU_WIN, day: currentDay() });
    const res = await claim({ gameId, flow: "mode" }, player);
    assert.equal(res.status, 200);
    // Paid already, not held back by the cap: no limit note.
    assert.deepEqual(await res.json(), { total: 0, breakdown: [], rating: null, capped: false });
    assert.deepEqual(await awardsOf(player.id), [{ source: "game", ref: gameId, amount: COINS.CPU_WIN }]);
    assert.equal((await wallet(player)).coins, 500);
  });

  test("near the daily cap, a game pays only what's left under it", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const left = 30;
    await insertAward(player.id, {
      source: "mission",
      ref: "earlier",
      amount: DAILY_COIN_CAP - left,
      day: currentDay(),
    });
    const gameId = await savedGame(player.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    const res = await claim({ gameId, flow: "mode" }, player);
    assert.equal(res.status, 200);
    // The cap took the rest: the results screen says so.
    assert.deepEqual(await res.json(), {
      total: left,
      breakdown: [{ label: "Game", amount: left }],
      rating: null,
      capped: true,
    });
    assert.deepEqual(await awardsOf(player.id), [
      { source: "game", ref: gameId, amount: left },
      { source: "mission", ref: "earlier", amount: DAILY_COIN_CAP - left },
    ]);
    assert.equal((await wallet(player)).coins, left);
  });

  test("hourly rating pay doesn't count toward the daily cap", async () => {
    const player = await playerWithProfile({ coins: 0 });
    await insertAward(player.id, { source: RATING_PAY_SOURCE, ref: "hour", amount: DAILY_COIN_CAP, day: currentDay() });
    const gameId = await savedGame(player.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    const res = await claim({ gameId, flow: "mode" }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      total: COINS.CPU_WIN,
      breakdown: [{ label: "Win", amount: COINS.CPU_WIN }],
      rating: null,
      capped: false,
    });
    assert.equal((await wallet(player)).coins, COINS.CPU_WIN);
  });

  test("at the daily cap, a game pays nothing and nothing is written to the ledger", async () => {
    const player = await playerWithProfile({ coins: 0 });
    await insertAward(player.id, { source: "mission", ref: "earlier", amount: DAILY_COIN_CAP, day: currentDay() });
    const gameId = await savedGame(player.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    const res = await claim({ gameId, flow: "mode" }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { total: 0, breakdown: [], rating: null, capped: true });
    assert.deepEqual(await awardsOf(player.id), [{ source: "mission", ref: "earlier", amount: DAILY_COIN_CAP }]);
    assert.equal((await wallet(player)).coins, 0);
  });

  test("a signed-out visitor can't claim (401)", async () => {
    const owner = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(owner.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    assert.equal((await errorOf(await claim({ gameId, flow: "mode" }, null))).status, 401);
    assert.deepEqual(await awardsOf(owner.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing or non-text game id, an unknown flow, or a body that isn't JSON is refused (400) and pays nothing", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(player.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    for (const body of ["nope", { flow: "mode" }, { gameId: 5, flow: "mode" }, { gameId, flow: "pvp" }, { gameId }]) {
      assert.deepEqual(
        await errorOf(await claim(body, player)),
        { status: 400, error: "Bad request." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(await awardsOf(player.id), []);
    assert.deepEqual(await wallet(player), { coins: 0, streak_count: 0, streak_last_date: null });
  });

  test("a game id that isn't a saved game is not found (404)", async () => {
    const player = await playerWithProfile({ coins: 0 });
    for (const gameId of ["00000000-0000-4000-8000-000000000000", "g1"]) {
      assert.deepEqual(await errorOf(await claim({ gameId, flow: "mode" }, player)), {
        status: 404,
        error: "Game not found.",
      });
    }
    assert.deepEqual(await awardsOf(player.id), []);
  });
});
