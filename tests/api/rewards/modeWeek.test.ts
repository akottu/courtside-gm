/**
 * Action: a player saves their Weekly Mode game and claims its rewards
 * with the try's token (POST /api/games/rewards, { gameId, flow: "mode",
 * modeWeekToken }). The server links the game to the try when it's the
 * player's own game in the week's mode and that day's pool, saved after the
 * try opened; a token that already has its game opens another try for a new
 * one (a replay from the same page) (src/server/modeWeek.ts linkModeWeekGame).
 * Runs against the local Supabase stack; the week is the real current one.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { currentModeWeek, currentModeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { playerWithProfile, savedGame } from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
let START: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/games/rewards/route"));
  ({ POST: START } = await import("@/app/api/mode-week/route"));
});

const week = () => currentModeWeek(new Date());
const today = () => currentModeWeekDay(new Date());
const claim = (body: unknown, player: TestPlayer) => POST(post("/api/games/rewards", body, player));

/** Starting state: a player with an open ranked try; returns them and its token. */
async function playerWithTry(): Promise<{ me: TestPlayer; token: string }> {
  const me = await playerWithProfile({ coins: 0 });
  const res = await START(post("/api/mode-week", { week: week().id }, me));
  const { token } = (await res.json()) as { token: string };
  return { me, token };
}
const weekGame = (userId: string, over: { category?: string; mode?: string } = {}) =>
  savedGame(userId, {
    mode: today().mode,
    category: today().pool,
    won: true,
    seriesResult: "4-1",
    // The browser's save is stamped by the database after the try opened; a second on keeps clocks apart.
    playedAt: new Date(Date.now() + 1000),
    ...over,
  });

/** Ending state: the games the player's tries are linked to (null for an open try), sorted. */
async function linkedGames(userId: string): Promise<(string | null)[]> {
  const { data, error } = await admin.from("mode_week_entries").select("game_id").eq("user_id", userId);
  if (error) throw new Error(error.message);
  return data.map((t) => t.game_id as string | null).sort();
}
const linkedGame = async (userId: string) => (await linkedGames(userId))[0] ?? null;

describe("rewards for a Weekly Mode game", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the try's token links the saved game, and the reply says it counts", async () => {
    const { me, token } = await playerWithTry();
    const gameId = await weekGame(me.id);
    const res = await claim({ gameId, flow: "mode", modeWeekToken: token }, me);
    assert.equal(res.status, 200);
    assert.equal(((await res.json()) as { modeWeek: boolean }).modeWeek, true);
    assert.equal(await linkedGame(me.id), gameId);
  });

  test("a second game on the same token (a replay from the page) counts as a try of its own", async () => {
    const { me, token } = await playerWithTry();
    const first = await weekGame(me.id);
    await claim({ gameId: first, flow: "mode", modeWeekToken: token }, me);
    const second = await weekGame(me.id);
    const res = await claim({ gameId: second, flow: "mode", modeWeekToken: token }, me);
    assert.equal(((await res.json()) as { modeWeek: boolean }).modeWeek, true);
    assert.deepEqual(await linkedGames(me.id), [first, second].sort());
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("the same game claimed twice is on the board once", async () => {
    const { me, token } = await playerWithTry();
    const gameId = await weekGame(me.id);
    await claim({ gameId, flow: "mode", modeWeekToken: token }, me);
    await claim({ gameId, flow: "mode", modeWeekToken: token }, me);
    assert.deepEqual(await linkedGames(me.id), [gameId]);
  });

  test("a game in another pool doesn't count", async () => {
    const { me, token } = await playerWithTry();
    const gameId = await weekGame(me.id, { category: "not-this-weeks-pool" });
    const res = await claim({ gameId, flow: "mode", modeWeekToken: token }, me);
    assert.equal(((await res.json()) as { modeWeek: boolean }).modeWeek, false);
    assert.equal(await linkedGame(me.id), null);
  });

  test("someone else's token doesn't link the caller's game", async () => {
    const { me } = await playerWithTry();
    const other = await playerWithTry();
    const gameId = await weekGame(me.id);
    const res = await claim({ gameId, flow: "mode", modeWeekToken: other.token }, me);
    assert.equal(((await res.json()) as { modeWeek: boolean }).modeWeek, false);
    assert.equal(await linkedGame(other.me.id), null);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("a token that isn't a uuid is ignored: the game is rewarded, nothing is linked", async () => {
    const { me } = await playerWithTry();
    const gameId = await weekGame(me.id);
    const res = await claim({ gameId, flow: "mode", modeWeekToken: "not-a-token" }, me);
    assert.equal(res.status, 200);
    assert.equal("modeWeek" in ((await res.json()) as object), false);
    assert.equal(await linkedGame(me.id), null);
  });
});
