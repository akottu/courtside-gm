/**
 * Action: a signed-in player finishes today's Connections and the server
 * rates it (POST /api/connections, { day, guesses }). The server replays the
 * guesses against the day's puzzle (src/server/dailyPuzzles.ts): solved with
 * 0-1 mistakes is a win, solved with more a draw, not solved a loss; an
 * unfinished puzzle is refused, and only the first try moves the ratings
 * and pays coins (a win's, a draw's or a loss's).
 * Runs against the local Supabase stack; today is the real Eastern day.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { dailyConnectionsSeed, makeConnections } from "@/domain/modes/connections";
import { currentDay } from "@/domain/progression/missions";
import { puzzleCoins } from "@/domain/progression/coins";
import { coinsOf } from "../../helpers/payoutApi";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/connections/route"));
});

const send = (body: unknown, player: TestPlayer | null) => POST(post("/api/connections", body, player));
const puzzle = () => makeConnections(dailyConnectionsSeed(currentDay()));
const groups = () => puzzle().groups.map((g) => g.players);
/** A wrong guess: one from each group. */
const wrong = (n: number) => {
  const g = groups();
  return [g[0][n], g[1][n], g[2][n], g[3][n]];
};

describe("connections rate", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("solved without a mistake is a win", async () => {
    const me = await newSignedInPlayer();
    const res = await send({ day: currentDay(), guesses: groups() }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { won: boolean; mistakes: number; rating: { rated: boolean; result: number } };
    assert.deepEqual([body.won, body.mistakes, body.rating.rated, body.rating.result], [true, 0, true, 1]);
  });

  test("the first try pays the day's puzzle coins (a win's), once; a second try pays nothing", async () => {
    const me = await newSignedInPlayer();
    const [before] = await coinsOf([me.id]);
    const first = (await (await send({ day: currentDay(), guesses: groups() }, me)).json()) as {
      rating: { coins?: number };
    };
    assert.equal(first.rating.coins, puzzleCoins(1));
    const again = (await (await send({ day: currentDay(), guesses: groups() }, me)).json()) as {
      rating: { rated: boolean; coins?: number };
    };
    assert.equal(again.rating.rated, false);
    assert.deepEqual(await coinsOf([me.id]), [before + puzzleCoins(1)]);
  });

  test("solved with two mistakes is a draw", async () => {
    const me = await newSignedInPlayer();
    const body = (await (await send({ day: currentDay(), guesses: [wrong(0), wrong(1), ...groups()] }, me)).json()) as {
      rating: { result: number };
    };
    assert.equal(body.rating.result, 0.5);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("four mistakes is a loss", async () => {
    const me = await newSignedInPlayer();
    const body = (await (await send({ day: currentDay(), guesses: [0, 1, 2, 3].map(wrong) }, me)).json()) as {
      won: boolean;
      rating: { result: number };
    };
    assert.deepEqual([body.won, body.rating.result], [false, 0]);
  });

  test("an unfinished puzzle is refused", async () => {
    const me = await newSignedInPlayer();
    assert.equal((await errorOf(await send({ day: currentDay(), guesses: groups().slice(0, 2) }, me))).status, 400);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("signed out, another day, or guesses that aren't four player ids are refused", async () => {
    assert.equal((await send({ day: currentDay(), guesses: groups() }, null)).status, 401);
    const me = await newSignedInPlayer();
    assert.equal((await send({ day: "2026-01-01", guesses: groups() }, me)).status, 409);
    for (const guesses of ["x", [[1, 2, 3]], [["a", "b", "c", "d"]]])
      assert.equal((await errorOf(await send({ day: currentDay(), guesses }, me))).status, 400);
  });
});
