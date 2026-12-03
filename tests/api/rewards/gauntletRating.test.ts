/**
 * Action: a player saves a solo Gauntlet round and claims its rewards with
 * the round's CPU level (POST /api/games/rewards, { gameId, flow: "mode",
 * difficulty }). The round is rated like any CPU game, in its own
 * 'solo-gauntlet' rating ('gauntlet' is The Cut's group rating;
 * src/server/cpuRating.ts). Runs against the local Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { playerWithProfile, savedGame } from "../../helpers/economyApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/games/rewards/route"));
});

const claim = (body: unknown, player: TestPlayer) => POST(post("/api/games/rewards", body, player));

async function ratingsOf(id: string) {
  const { data, error } = await admin.from("ratings").select("format, wins, losses").eq("user_id", id);
  if (error) throw new Error(error.message);
  return data;
}

describe("rewards for a solo Gauntlet round", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a won round against a Pro moves the player's solo Gauntlet rating up", async () => {
    const me = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(me.id, { mode: "gauntlet", won: true, seriesResult: "4-1" });
    const res = await claim({ gameId, flow: "mode", difficulty: "pro" }, me);
    assert.equal(res.status, 200);
    const { rating } = (await res.json()) as { rating: { format: string; tier: string; change: number } };
    assert.deepEqual([rating.format, rating.tier], ["solo-gauntlet", "pro"]);
    assert.ok(rating.change > 0);
    assert.deepEqual(await ratingsOf(me.id), [{ format: "solo-gauntlet", wins: 1, losses: 0 }]);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a lost round moves it down, and The Cut's 'gauntlet' rating isn't touched", async () => {
    const me = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(me.id, { mode: "gauntlet", won: false, seriesResult: "4-2" });
    const { rating } = (await (await claim({ gameId, flow: "mode", difficulty: "legend" }, me)).json()) as {
      rating: { change: number };
    };
    assert.ok(rating.change < 0);
    assert.deepEqual(await ratingsOf(me.id), [{ format: "solo-gauntlet", wins: 0, losses: 1 }]);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("without a CPU level the round isn't rated", async () => {
    const me = await playerWithProfile({ coins: 0 });
    const gameId = await savedGame(me.id, { mode: "gauntlet", won: true, seriesResult: "4-0" });
    const body = (await (await claim({ gameId, flow: "mode" }, me)).json()) as { rating: unknown };
    assert.equal(body.rating, null);
    assert.deepEqual(await ratingsOf(me.id), []);
  });
});
