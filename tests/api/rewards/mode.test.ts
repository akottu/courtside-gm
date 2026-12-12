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
import { COINS, PRIZE_SOURCES } from "@/domain/progression/coins";
import { CINDERELLA_ROUND_COUNT } from "@/domain/modes/cinderella";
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
    const gameId = await savedGame(player.id, { mode: "mystery", won: true, seriesResult: "4-2" });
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

  test("each mode pays by how hard it is: Blacktop three quarters of the base, Full GM double", async () => {
    const short = await playerWithProfile({ coins: 0 });
    const long = await playerWithProfile({ coins: 0 });
    const blacktop = await savedGame(short.id, { mode: "blacktop", won: true, seriesResult: "4-2" });
    const fullGm = await savedGame(long.id, { mode: "full-gm", won: true, seriesResult: "4-2" });
    assert.equal((await claim({ gameId: blacktop, flow: "mode" }, short)).status, 200);
    assert.equal((await claim({ gameId: fullGm, flow: "mode" }, long)).status, 200);
    assert.equal((await wallet(short)).coins, COINS.CPU_WIN * COINS.BLACKTOP_MULTIPLIER);
    assert.equal((await wallet(long)).coins, COINS.CPU_WIN * COINS.FULL_GM_MULTIPLIER);
  });

  test("a Playoff Run pays 100 a round won and the title on top", async () => {
    const champ = await playerWithProfile({ coins: 0 });
    const out = await playerWithProfile({ coins: 0 });
    const won = await savedGame(champ.id, { mode: "playoff-run", won: true, seriesResult: "3-0" });
    const lost = await savedGame(out.id, { mode: "playoff-run", won: false, seriesResult: "1-1" });
    assert.equal((await claim({ gameId: won, flow: "mode" }, champ)).status, 200);
    assert.equal((await claim({ gameId: lost, flow: "mode" }, out)).status, 200);
    assert.equal((await wallet(champ)).coins, 3 * COINS.CPU_WIN + COINS.PLAYOFF_RUN_TITLE);
    assert.equal((await wallet(out)).coins, COINS.CPU_WIN);
  });

  test("Cinderella's sixth straight win is the title: it pays the title on top, once", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const t0 = Date.now() - 10 * 60_000;
    const ids: string[] = [];
    for (let i = 0; i < CINDERELLA_ROUND_COUNT; i++)
      ids.push(
        await savedGame(player.id, {
          mode: "cinderella",
          won: true,
          seriesResult: "4-2",
          playedAt: new Date(t0 + i * 60_000),
        }),
      );
    const last = ids[ids.length - 1];
    const res = await claim({ gameId: last, flow: "mode", gauntletRound: CINDERELLA_ROUND_COUNT }, player);
    assert.equal(res.status, 200);
    const awards = await awardsOf(player.id);
    assert.deepEqual(
      awards.filter((a) => a.source === "cinderella_title"),
      [{ source: "cinderella_title", ref: last, amount: COINS.CINDERELLA_TITLE }],
    );
    // Claimed again, nothing more.
    await claim({ gameId: last, flow: "mode", gauntletRound: CINDERELLA_ROUND_COUNT }, player);
    assert.equal((await awardsOf(player.id)).filter((a) => a.source === "cinderella_title").length, 1);
  });

  test("a title claimed with a loss inside the last six rounds pays no title", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const t0 = Date.now() - 10 * 60_000;
    let last = "";
    for (let i = 0; i < CINDERELLA_ROUND_COUNT; i++)
      last = await savedGame(player.id, {
        mode: "cinderella",
        won: i !== 2,
        seriesResult: "4-2",
        playedAt: new Date(t0 + i * 60_000),
      });
    assert.equal(
      (await claim({ gameId: last, flow: "mode", gauntletRound: CINDERELLA_ROUND_COUNT }, player)).status,
      200,
    );
    assert.deepEqual(
      (await awardsOf(player.id)).filter((a) => a.source === "cinderella_title"),
      [],
    );
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("claiming the same game again pays nothing more", async () => {
    const player = await playerWithProfile({ coins: 500 });
    const gameId = await savedGame(player.id, { mode: "mystery", won: true, seriesResult: "4-2" });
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
    const gameId = await savedGame(player.id, { mode: "mystery", won: true, seriesResult: "4-2" });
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
    const gameId = await savedGame(player.id, { mode: "mystery", won: true, seriesResult: "4-2" });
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

  test("board prizes don't count toward the daily cap", async () => {
    const player = await playerWithProfile({ coins: 0 });
    for (const source of PRIZE_SOURCES)
      await insertAward(player.id, { source, ref: "prize", amount: DAILY_COIN_CAP, day: currentDay() });
    const gameId = await savedGame(player.id, { mode: "mystery", won: true, seriesResult: "4-2" });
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
    const gameId = await savedGame(player.id, { mode: "mystery", won: true, seriesResult: "4-2" });
    const res = await claim({ gameId, flow: "mode" }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { total: 0, breakdown: [], rating: null, capped: true });
    assert.deepEqual(await awardsOf(player.id), [{ source: "mission", ref: "earlier", amount: DAILY_COIN_CAP }]);
    assert.equal((await wallet(player)).coins, 0);
  });

  test("a signed-out visitor can't claim (401)", async () => {
    const owner = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(owner.id, { mode: "mystery", won: true, seriesResult: "4-2" });
    assert.equal((await errorOf(await claim({ gameId, flow: "mode" }, null))).status, 401);
    assert.deepEqual(await awardsOf(owner.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing or non-text game id, an unknown flow, or a body that isn't JSON is refused (400) and pays nothing", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(player.id, { mode: "mystery", won: true, seriesResult: "4-2" });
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

  test("a head-to-head side or a group game's series isn't paid here (409): they pay through their match or group", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const rows = [
      await savedGame(player.id, { mode: "pvp_async", won: true, seriesResult: "4-0" }),
      await savedGame(player.id, { mode: "group", won: true, seriesResult: "4-0", groupSeries: "final" }),
    ];
    for (const gameId of rows) {
      assert.deepEqual(await errorOf(await claim({ gameId, flow: "mode" }, player)), {
        status: 409,
        error: "This game pays through its match or group.",
      });
    }
    assert.deepEqual(await awardsOf(player.id), []);
    assert.equal((await wallet(player)).coins, 0);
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
