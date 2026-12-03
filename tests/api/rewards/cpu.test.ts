/**
 * Action: a signed-in player claims the rewards for a standard CPU game they
 * just saved (POST /api/games/rewards, { gameId, flow: "cpu" }): game coins
 * (Standard pays double), streak coins, missions and pool unlocks, each once
 * through the coin_awards ledger. Runs against the local Supabase stack: real
 * sign-in, real database, the real route.
 *
 * Uses the real clock (the streak's "today" is the database's). Which missions
 * one game completes depends on the day, so mission coins are checked as part
 * of "the balance and the total match the ledger", not one by one.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { currentDay } from "@/domain/progression/missions";
import { REWARD_WINDOW_MS } from "@/server/rewards";
import { errorOf, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { awardsOf, insertAward, playerWithProfile, profileOf, savedGame, type Award } from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/games/rewards/route"));
});

const claim = (body: unknown, player?: TestPlayer | null) => POST(post("/api/games/rewards", body, player));

const X = COINS.STANDARD_MULTIPLIER;
/** Michael Jordan (5x MVP) and LeBron James (4x MVP), players.json ids 1 and 2. */
const MVP_ROSTER = [1, 2];

function dayBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

const sum = (awards: Award[]) => awards.reduce((s, a) => s + a.amount, 0);
const award = (awards: Award[], source: string) => awards.filter((a) => a.source === source);

describe("rewards for a standard CPU game", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a 4-0 win pays double win and sweep coins once, and the balance and total match the ledger", async () => {
    const player = await playerWithProfile({ coins: 200 });
    const gameId = await savedGame(player.id, { won: true, seriesResult: "4-0" });
    const res = await claim({ gameId, flow: "cpu" }, player);
    assert.equal(res.status, 200);
    const json = await res.json();
    const awards = await awardsOf(player.id);
    assert.deepEqual(award(awards, "game"), [
      { source: "game", ref: gameId, amount: (COINS.CPU_WIN + COINS.SWEEP_BONUS) * X },
    ]);
    assert.deepEqual(award(awards, "streak"), [], "no streak to keep going, so no streak coins");
    assert.deepEqual(json.breakdown.slice(0, 2), [
      { label: "Win", amount: COINS.CPU_WIN * X },
      { label: "Sweep", amount: COINS.SWEEP_BONUS * X },
    ]);
    assert.equal(json.total, sum(awards));
    assert.equal((await profileOf<{ coins: number }>(player.id, "coins")).coins, 200 + sum(awards));
  });

  test("keeping a daily streak going pays the streak coins for today, once", async () => {
    const player = await playerWithProfile({ coins: 0, streak_count: 3, streak_last_date: dayBefore(currentDay()) });
    const gameId = await savedGame(player.id, { won: false, seriesResult: "4-1" });
    assert.equal((await claim({ gameId, flow: "cpu" }, player)).status, 200);
    const awards = await awardsOf(player.id);
    assert.deepEqual(award(awards, "streak"), [{ source: "streak", ref: currentDay(), amount: COINS.STREAK_DAY }]);
    assert.deepEqual(award(awards, "game"), [{ source: "game", ref: gameId, amount: COINS.CPU_LOSS * X }]);
    assert.deepEqual(await profileOf(player.id, "coins, streak_count"), { coins: sum(awards), streak_count: 4 });
  });

  test("a win with two MVPs on the roster unlocks the MVPs pool", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(player.id, { won: true, seriesResult: "4-2", roster: MVP_ROSTER });
    assert.equal((await claim({ gameId, flow: "cpu" }, player)).status, 200);
    const { unlocked_pools } = await profileOf<{ unlocked_pools: string[] }>(player.id, "unlocked_pools");
    assert.ok(unlocked_pools.includes("mvps"), `unlocked: ${unlocked_pools.join(", ")}`);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a loss with the same roster unlocks nothing", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(player.id, { won: false, seriesResult: "4-2", roster: MVP_ROSTER });
    assert.equal((await claim({ gameId, flow: "cpu" }, player)).status, 200);
    assert.deepEqual(await profileOf(player.id, "unlocked_pools"), { unlocked_pools: [] });
  });

  test("claiming the same game again pays nothing more", async () => {
    // Starting state: today's streak already counted and paid, and this game already claimed once.
    const today = currentDay();
    const player = await playerWithProfile({ coins: 0, streak_count: 2, streak_last_date: today });
    await insertAward(player.id, { source: "streak", ref: today, amount: COINS.STREAK_DAY, day: today });
    const gameId = await savedGame(player.id, { won: true, seriesResult: "4-2" });
    assert.equal((await claim({ gameId, flow: "cpu" }, player)).status, 200);
    await admin.from("profiles").update({ coins: 0 }).eq("id", player.id);
    const first = await awardsOf(player.id);
    const res = await claim({ gameId, flow: "cpu" }, player);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).total, 0);
    assert.deepEqual(await awardsOf(player.id), first);
    assert.equal((await profileOf<{ coins: number }>(player.id, "coins")).coins, 0, "no coins credited");
  });

  test("someone else's game is not found (404), whatever userId the body names, and pays no one", async () => {
    const owner = await playerWithProfile({ coins: 0 });
    const caller = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(owner.id, { won: true, seriesResult: "4-0" });
    assert.deepEqual(await errorOf(await claim({ gameId, flow: "cpu", userId: owner.id }, caller)), {
      status: 404,
      error: "Game not found.",
    });
    assert.deepEqual(await awardsOf(owner.id), []);
    assert.deepEqual(await awardsOf(caller.id), []);
    assert.deepEqual(await profileOf(caller.id, "coins, streak_count"), { coins: 0, streak_count: 0 });
  });

  test("a game saved longer ago than the reward window is refused (409) and pays nothing", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const playedAt = new Date(Date.now() - REWARD_WINDOW_MS - 60_000);
    const gameId = await savedGame(player.id, { won: true, seriesResult: "4-0", playedAt });
    assert.deepEqual(await errorOf(await claim({ gameId, flow: "cpu" }, player)), {
      status: 409,
      error: "This game is too old to reward.",
    });
    assert.deepEqual(await awardsOf(player.id), []);
    assert.deepEqual(await profileOf(player.id, "coins, streak_count"), { coins: 0, streak_count: 0 });
  });

  test("a signed-out visitor can't claim (401)", async () => {
    const owner = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(owner.id, { won: true, seriesResult: "4-2" });
    assert.equal((await errorOf(await claim({ gameId, flow: "cpu" }, null))).status, 401);
    assert.deepEqual(await awardsOf(owner.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing or non-text game id, an unknown flow, or a body that isn't JSON is refused (400) and pays nothing", async () => {
    const player = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(player.id, { won: true, seriesResult: "4-2" });
    for (const body of ["nope", { flow: "cpu" }, { gameId: 5, flow: "cpu" }, { gameId, flow: "pvp" }]) {
      assert.deepEqual(
        await errorOf(await claim(body, player)),
        { status: 400, error: "Bad request." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(await awardsOf(player.id), []);
    assert.deepEqual(await profileOf(player.id, "coins, streak_count"), { coins: 0, streak_count: 0 });
  });
});
