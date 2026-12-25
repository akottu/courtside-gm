/**
 * Action: a signed-in player finishes a Higher or Lower run and the server
 * records it (POST /api/higher-lower, { seed, guesses }). The server replays
 * the guesses against the seed's run to get the streak; a day's run counts
 * once a player, endless runs ("hl-x-…") every time (src/server/higherLower.ts).
 * Both are rated, the first finish of each run; only the day's pays coins.
 * Returns { streak, counted, best, rating }. Runs against the local Supabase stack:
 * real sign-in, real database, the real route.
 *
 * Today is the real Eastern day (the route reads the clock); each test makes
 * its own player, so its rows are its own.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { dailyRunSeed, endlessSeed, higherLowerRun, HL_RUN_LENGTH, type Guess } from "@/domain/modes/higherLower";
import { currentDay } from "@/domain/progression/missions";
import { DAILY_PUZZLE_START, higherLowerResult } from "@/domain/modes/dailyRatings";
import { puzzleRatingChange } from "@/domain/modes/perfectPuzzles";
import { kFor, RATING_START } from "@/domain/pvp/rating";
import { puzzleCoins } from "@/domain/progression/coins";
import { coinsOf } from "../../helpers/payoutApi";
import { awardsOf } from "../../helpers/economyApi";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/higher-lower/route"));
});

const record = (body: unknown, player: TestPlayer | null) => POST(post("/api/higher-lower", body, player));

/** A finished run on `seed`: `streak` right guesses, then a miss. */
function finished(seed: string, streak: number): { seed: string; guesses: Guess[] } {
  const run = higherLowerRun(seed);
  const right = (i: number): Guess => (run[i + 1].rating > run[i].rating ? "higher" : "lower");
  const guesses = Array.from({ length: streak }, (_, i) => right(i));
  guesses.push(right(streak) === "higher" ? "lower" : "higher");
  return { seed, guesses };
}
const today = () => dailyRunSeed(currentDay());

/** Ending state: the player's stored runs, oldest first. */
async function runsOf(id: string) {
  const { data, error } = await admin
    .from("higher_lower_runs")
    .select("daily, day, seed, streak")
    .eq("user_id", id)
    .order("id");
  if (error) throw new Error(error.message);
  return data;
}

describe("higher-lower", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("today's run is replayed on the server and its streak is recorded for the caller", async () => {
    const me = await newSignedInPlayer();
    const res = await record(finished(today(), 6), me);
    assert.equal(res.status, 200);
    const { rating, ...body } = (await res.json()) as { rating: { rated: boolean; result: number } };
    assert.deepEqual(body, { streak: 6, counted: true, best: 6 });
    // The day's run is also a rated game: 6 in a row is a draw (5 to 9).
    assert.deepEqual([rating.rated, rating.result], [true, 0.5]);
    assert.deepEqual(await runsOf(me.id), [{ daily: true, day: currentDay(), seed: today(), streak: 6 }]);
  });

  test("the day's first run pays the puzzle's coins (a draw's for 6 in a row), once; the next run pays nothing", async () => {
    const me = await newSignedInPlayer();
    const [before] = await coinsOf([me.id]);
    const first = (await (await record(finished(today(), 6), me)).json()) as { rating: { coins?: number } };
    // The puzzle's own award is a draw's coins. The run may also finish one of the day's missions (which missions
    // they are depends on the day), and those pay too: the reply's coins are everything this run credited.
    const awards = await awardsOf(me.id);
    assert.deepEqual(
      awards.filter((a) => a.source === "puzzle").map((a) => a.amount),
      [puzzleCoins(0.5)],
    );
    const credited = awards.reduce((n, a) => n + a.amount, 0);
    assert.equal(first.rating.coins, credited);
    const again = (await (await record(finished(today(), 12), me)).json()) as { rating: { rated: boolean } };
    assert.equal(again.rating.rated, false);
    assert.deepEqual(await awardsOf(me.id), awards, "the second run adds nothing to the ledger");
    assert.deepEqual(await coinsOf([me.id]), [before + credited]);
  });

  test("the best is the caller's best run ever, when an earlier one was longer", async () => {
    const me = await newSignedInPlayer();
    const old = endlessSeed(0.25);
    const { error } = await admin
      .from("higher_lower_runs")
      .insert({ user_id: me.id, daily: false, day: "2026-01-01", seed: old, streak: 9 });
    if (error) throw new Error(error.message);
    const { rating: _r, ...body } = (await (await record(finished(today(), 4), me)).json()) as { rating: unknown };
    assert.deepEqual(body, { streak: 4, counted: true, best: 9 });
  });

  test("endless runs count every time, and the server scores the guesses, not anything else in the body", async () => {
    const me = await newSignedInPlayer();
    const seed = endlessSeed(0.5);
    for (const streak of [3, 5]) {
      const res = await record({ ...finished(seed, streak), streak: 199, userId: "someone-else" }, me);
      const { rating: _r, ...body } = (await res.json()) as { rating: unknown };
      assert.deepEqual(body, { streak, counted: true, best: streak });
    }
    assert.deepEqual(
      (await runsOf(me.id)).map((r) => [r.daily, r.streak]),
      [
        [false, 3],
        [false, 5],
      ],
    );
  });

  test("an endless run is rated too, by its seed: its first finish moves the rating and pays no coins; a second finish of it isn't rated", async () => {
    const me = await newSignedInPlayer();
    const seed = endlessSeed(0.375);
    const [coinsBefore] = await coinsOf([me.id]);
    const first = (await (await record(finished(seed, 11), me)).json()) as {
      rating: { rated: boolean; result: number; change: number; coins?: number };
    };
    assert.deepEqual([first.rating.rated, first.rating.result], [true, 1], "11 in a row wins");
    assert.equal(first.rating.change, puzzleRatingChange(RATING_START, DAILY_PUZZLE_START, 1, kFor(0)));
    assert.equal(first.rating.coins, undefined, "practice runs pay no coins");
    const again = (await (await record(finished(seed, 2), me)).json()) as { rating: { rated: boolean } };
    assert.equal(again.rating.rated, false);
    const { data: attempts, error } = await admin
      .from("puzzle_attempts")
      .select("puzzle_id, result")
      .eq("user_id", me.id);
    if (error) throw new Error(error.message);
    assert.deepEqual(attempts, [{ puzzle_id: `higher-lower:${seed}`, result: 1 }]);
    assert.deepEqual(await coinsOf([me.id]), [coinsBefore]);
  });

  test("a run with every guess right to the end is finished without a miss, and its full streak is recorded", async () => {
    const me = await newSignedInPlayer();
    const seed = endlessSeed(0.75);
    const run = higherLowerRun(seed);
    const guesses = run.slice(1).map((next, i): Guess => (next.rating > run[i].rating ? "higher" : "lower"));
    const res = await record({ seed, guesses }, me);
    const { rating: _r, ...body } = (await res.json()) as { rating: unknown };
    assert.deepEqual(body, { streak: run.length - 1, counted: true, best: run.length - 1 });
    assert.deepEqual(
      (await runsOf(me.id)).map((r) => r.streak),
      [run.length - 1],
    );
  });

  test("a drawn day counts as a game: after 19 wins and losses and a draw, today's run is rated with the K for 20 games", async () => {
    const me = await newSignedInPlayer();
    const ratings = await admin
      .from("ratings")
      .insert({ user_id: me.id, format: "higher-lower", rating: 1300, wins: 10, losses: 9 });
    if (ratings.error) throw new Error(ratings.error.message);
    // An earlier day's rated try that drew (5 to 9 in a row).
    const drew = await admin.from("puzzle_attempts").insert({
      user_id: me.id,
      puzzle_id: "higher-lower:2000-01-01",
      picks: [],
      score: 6,
      result: 0.5,
      rating_before: 1300,
      rating_change: 0,
      puzzle_rating_before: DAILY_PUZZLE_START,
    });
    if (drew.error) throw new Error(drew.error.message);
    const res = await record(finished(today(), 12), me);
    const { rating } = (await res.json()) as { rating: { rated: boolean; change: number; puzzleRating: number } };
    assert.notEqual(kFor(20), kFor(19), "20 games is past the provisional K");
    assert.deepEqual(
      [rating.rated, rating.change],
      [true, puzzleRatingChange(1300, rating.puzzleRating, higherLowerResult(12), kFor(20))],
    );
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a second try at today's run is scored but not counted, and only the first is stored", async () => {
    const me = await newSignedInPlayer();
    await record(finished(today(), 7), me);
    const res = await record(finished(today(), 2), me);
    assert.equal(res.status, 200);
    const { rating, ...body } = (await res.json()) as { rating: { rated: boolean; change: number } };
    assert.deepEqual(body, { streak: 2, counted: false, best: 7 });
    // Only the first try moves the rating.
    assert.deepEqual([rating.rated, rating.change], [false, 0]);
    assert.deepEqual(
      (await runsOf(me.id)).map((r) => r.streak),
      [7],
    );
  });

  test("a second try at today's run that goes further still isn't counted: the first, shorter streak stays, and so does the best", async () => {
    const me = await newSignedInPlayer();
    await record(finished(today(), 2), me);
    const res = await record(finished(today(), 8), me);
    assert.equal(res.status, 200);
    const out = (await res.json()) as { streak: number; counted: boolean; best: number };
    // The best counts saved runs only: the uncounted 8 doesn't raise it.
    assert.deepEqual([out.streak, out.counted, out.best], [8, false, 2]);
    assert.deepEqual(await runsOf(me.id), [{ daily: true, day: currentDay(), seed: today(), streak: 2 }]);
  });

  test("another day's run is refused (400) and nothing is stored", async () => {
    const me = await newSignedInPlayer();
    for (const day of ["2020-01-01", "2999-12-31"])
      assert.deepEqual(await errorOf(await record(finished(dailyRunSeed(day), 3), me)), {
        status: 400,
        error: "That's not today's run.",
      });
    assert.deepEqual(await runsOf(me.id), []);
  });

  test("a signed-out visitor's run isn't recorded (401)", async () => {
    assert.equal((await errorOf(await record(finished(today(), 3), null))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("guesses that stop before a miss, or go on after one, aren't a finished run (400); nothing is stored", async () => {
    const me = await newSignedInPlayer();
    const { seed, guesses } = finished(today(), 3);
    for (const g of [guesses.slice(0, 3), [...guesses, "higher" as Guess]])
      assert.deepEqual(await errorOf(await record({ seed, guesses: g }, me)), {
        status: 400,
        error: "Those guesses aren't a finished run.",
      });
    assert.deepEqual(await runsOf(me.id), []);
  });

  test("a made-up seed is refused (400) and nothing is stored", async () => {
    const me = await newSignedInPlayer();
    const { guesses } = finished(today(), 3);
    for (const seed of ["hl-nope", "hl-x-AB", "hl-2026-1-1", `x${today()}`])
      assert.equal((await errorOf(await record({ seed, guesses }, me))).status, 400, seed);
    assert.deepEqual(await runsOf(me.id), []);
  });

  test("guesses that aren't 'higher' or 'lower', none, too many, no seed, or a body that isn't JSON are a 400", async () => {
    const me = await newSignedInPlayer();
    const seed = today();
    const tooMany = Array.from({ length: HL_RUN_LENGTH + 1 }, () => "higher");
    for (const body of [
      { seed, guesses: ["up"] },
      { seed, guesses: [] },
      { seed, guesses: "higher" },
      { seed, guesses: tooMany },
      { guesses: ["higher"] },
      { seed: 7, guesses: ["higher"] },
      "not json",
    ])
      assert.deepEqual(
        await errorOf(await record(body, me)),
        { status: 400, error: "Bad request." },
        JSON.stringify(body).slice(0, 60),
      );
    assert.deepEqual(await runsOf(me.id), []);
  });
});
