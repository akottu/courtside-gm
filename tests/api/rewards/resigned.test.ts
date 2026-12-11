/**
 * Action: claiming the rewards for a game resigned during the draft (POST /api/games/rewards on a games row
 * with resigned = true): it's rated as a loss against its CPU level, and it pays nothing (no game coins, no
 * streak), so resigning can't farm loss coins. Runs against the local Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { awardsOf, playerWithProfile, profileOf, savedGame } from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/games/rewards/route"));
});

const claim = (body: unknown, player: TestPlayer) => POST(post("/api/games/rewards", body, player));

async function ratingsOf(id: string) {
  const { data, error } = await admin.from("ratings").select("wins, losses").eq("user_id", id);
  if (error) throw new Error(error.message);
  return data;
}

describe("rewards for a resigned game", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a resigned game against a Pro is a loss on the rating, and pays no coins or streak", async () => {
    const me = await playerWithProfile({ coins: 50 });
    const gameId = await savedGame(me.id, { mode: "mystery", won: false, seriesResult: "4-0", resigned: true });
    const res = await claim({ gameId, flow: "mode", difficulty: "pro" }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { total: number; breakdown: unknown[]; rating: { change: number } | null };
    assert.deepEqual([body.total, body.breakdown], [0, []]);
    assert.ok(body.rating && body.rating.change < 0, "the rating goes down");
    assert.deepEqual(await ratingsOf(me.id), [{ wins: 0, losses: 1 }]);
    assert.deepEqual(await awardsOf(me.id), []);
    assert.deepEqual(await profileOf<{ coins: number; streak_count: number }>(me.id, "coins, streak_count"), {
      coins: 50,
      streak_count: 0,
    });
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("the same loss not resigned pays the loss coins (resigning is what pays nothing)", async () => {
    const me = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(me.id, { mode: "mystery", won: false, seriesResult: "4-0" });
    const body = (await (await claim({ gameId, flow: "mode", difficulty: "pro" }, me)).json()) as { total: number };
    assert.ok(body.total > 0);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("a resigned Standard game without a CPU level pays nothing and isn't rated", async () => {
    const me = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(me.id, { mode: "cpu", won: false, seriesResult: "4-0", resigned: true });
    const body = (await (await claim({ gameId, flow: "mode" }, me)).json()) as { total: number; rating: unknown };
    assert.deepEqual([body.total, body.rating], [0, null]);
    assert.deepEqual(await awardsOf(me.id), []);
  });
});
