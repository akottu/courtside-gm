/**
 * Action: a signed-in player finishes today's Starting Five Grid and the
 * server rates it (POST /api/starting-grid, { day, guesses }). The server
 * replays the guesses against the day's grid (src/server/dailyPuzzles.ts):
 * all nine squares is a win, seven or eight a draw, fewer a loss; only the
 * first try moves the ratings. Runs against the local Supabase stack; today
 * is the real Eastern day, and the day's puzzle rating is shared, so tests
 * check each player's own result and rating.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { dailyGridSeed, makeGrid, squareAnswers, type GridGuess } from "@/domain/modes/startingGrid";
import { currentDay } from "@/domain/progression/missions";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/starting-grid/route"));
});

const send = (body: unknown, player: TestPlayer | null) => POST(post("/api/starting-grid", body, player));

/** Right answers for the first `n` squares of today's grid, a different player each. */
function rightGuesses(n: number): GridGuess[] {
  const grid = makeGrid(dailyGridSeed(currentDay()));
  const used = new Set<number>();
  const out: GridGuess[] = [];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      if (out.length >= n) continue;
      const pick = squareAnswers(grid.rows[row], grid.cols[col]).find((id) => !used.has(id))!;
      used.add(pick);
      out.push({ row, col, playerId: pick });
    }
  return out;
}

async function ratingOf(id: string) {
  const { data } = await admin.from("ratings").select("rating").eq("user_id", id).eq("format", "starting-grid");
  return data?.[0]?.rating as number | undefined;
}

describe("starting-grid rate", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a full grid is a win, and the player's grid rating goes up", async () => {
    const me = await newSignedInPlayer();
    const res = await send({ day: currentDay(), guesses: rightGuesses(9) }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { filled: number; rating: { rated: boolean; result: number; rating: number } };
    assert.deepEqual([body.filled, body.rating.rated, body.rating.result], [9, true, 1]);
    assert.ok(body.rating.rating > 1000);
    assert.equal(await ratingOf(me.id), body.rating.rating);
  });

  test("seven squares is a draw", async () => {
    const me = await newSignedInPlayer();
    const body = (await (await send({ day: currentDay(), guesses: rightGuesses(7) }, me)).json()) as {
      rating: { result: number };
    };
    assert.equal(body.rating.result, 0.5);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a second try changes nothing", async () => {
    const me = await newSignedInPlayer();
    await send({ day: currentDay(), guesses: rightGuesses(3) }, me);
    const before = await ratingOf(me.id);
    const body = (await (await send({ day: currentDay(), guesses: rightGuesses(9) }, me)).json()) as {
      rating: { rated: boolean };
    };
    assert.equal(body.rating.rated, false);
    assert.equal(await ratingOf(me.id), before);
  });

  test("another day's grid is refused", async () => {
    const me = await newSignedInPlayer();
    assert.equal((await send({ day: "2026-01-01", guesses: [] }, me)).status, 409);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("signed out, or guesses that aren't squares and players, are refused", async () => {
    assert.equal((await send({ day: currentDay(), guesses: [] }, null)).status, 401);
    const me = await newSignedInPlayer();
    for (const guesses of [
      "nope",
      [{ row: 3, col: 0, playerId: 1 }],
      [{ row: 0, col: 0, playerId: "x" }],
      Array(10).fill({ row: 0, col: 0, playerId: 1 }),
    ])
      assert.equal((await errorOf(await send({ day: currentDay(), guesses }, me))).status, 400);
    assert.equal(await ratingOf(me.id), undefined);
  });
});
