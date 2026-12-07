/**
 * Action: a signed-in player plays today's Beat the Number and the server
 * records it (POST /api/beat-the-number, { day, picks }). The server replays
 * the picks against the day's puzzle (src/server/beatTheNumber.ts), keeps the
 * first try and returns { won, cost, par, seriesResult, counted }. Runs
 * against the local Supabase stack; today is the real Eastern day.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { dailyBeatId, makeBeatPuzzle } from "@/domain/modes/beatTheNumber";
import { currentDay } from "@/domain/progression/missions";
import { newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/beat-the-number/route"));
});

const send = (body: unknown, player: TestPlayer | null) => POST(post("/api/beat-the-number", body, player));
const puzzle = () => makeBeatPuzzle(dailyBeatId(currentDay()));
const bestIds = () => puzzle().bestPicks.map((p) => p.player.id);

async function triesOf(id: string) {
  const { data, error } = await admin.from("beat_number_results").select("day, cost, won").eq("user_id", id);
  if (error) throw new Error(error.message);
  return data;
}

describe("beat-the-number", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("today's picks are replayed on the server and the first try is kept", async () => {
    const me = await newSignedInPlayer();
    const res = await send({ day: currentDay(), picks: bestIds() }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { won: boolean; cost: number; par: number; counted: boolean };
    assert.deepEqual(
      { won: body.won, cost: body.cost, par: body.par, counted: body.counted },
      { won: true, cost: puzzle().best, par: puzzle().par, counted: true },
    );
    assert.deepEqual(await triesOf(me.id), [{ day: currentDay(), cost: puzzle().best, won: true }]);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a second try the same day isn't kept", async () => {
    const me = await newSignedInPlayer();
    const cheapest = [...puzzle().market].sort((a, b) => a.price - b.price).slice(0, 5);
    await send({ day: currentDay(), picks: cheapest.map((p) => p.player.id) }, me);
    const res = await send({ day: currentDay(), picks: bestIds() }, me);
    assert.equal(((await res.json()) as { counted: boolean }).counted, false);
    assert.deepEqual(
      (await triesOf(me.id)).map((t) => t.won),
      [false],
    );
  });

  test("another day's puzzle is refused", async () => {
    const me = await newSignedInPlayer();
    const res = await send({ day: "2026-01-01", picks: bestIds() }, me);
    assert.equal(res.status, 409);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("signed out is refused", async () => {
    assert.equal((await send({ day: currentDay(), picks: bestIds() }, null)).status, 401);
  });

  test("picks that aren't five of the puzzle's players are refused", async () => {
    const me = await newSignedInPlayer();
    for (const picks of [bestIds().slice(0, 4), [...bestIds().slice(0, 4), -5], "1,2,3", [1.5, 2, 3, 4, 5]]) {
      const res = await send({ day: currentDay(), picks }, me);
      assert.equal(res.status, 400, JSON.stringify(picks));
    }
    assert.deepEqual(await triesOf(me.id), []);
  });
});
