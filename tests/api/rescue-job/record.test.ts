/**
 * Action: a signed-in player finishes today's Rescue Job and the server
 * records it (POST /api/rescue-job, { day, moves }). The server replays the
 * bids against the day's draft (src/server/rescueJob.ts), keeps the first try
 * and returns { won, seriesResult, teamScore, cpuScore, counted, rating }.
 * Runs against the local Supabase stack; today is the real Eastern day.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { dailyPuzzleId, practicePuzzleId } from "@/domain/modes/puzzleIds";
import {
  makeRescuePuzzle,
  rescueBestLine,
  rescueBid,
  rescueMoves,
  rescueSettle,
  rescueTeamScore,
  RESCUE_PASS,
} from "@/domain/modes/rescueJob";
import { currentDay } from "@/domain/progression/missions";
import { newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/rescue-job/route"));
});

const send = (body: unknown, player: TestPlayer | null) => POST(post("/api/rescue-job", body, player));
const puzzle = makeRescuePuzzle(dailyPuzzleId(currentDay()));
const best = rescueBestLine(puzzle)!;
const winning = rescueMoves(best);
/** Passing on everyone: a finished draft that loses (every rescue is checked for that). */
const passing = (() => {
  const moves: number[] = [];
  let s = rescueSettle(puzzle, puzzle.start);
  while (s.phase === "bidding") {
    moves.push(RESCUE_PASS);
    s = rescueSettle(puzzle, rescueBid(puzzle, s, RESCUE_PASS)!);
  }
  return moves;
})();

async function triesOf(id: string) {
  const { data, error } = await admin.from("rescue_job_results").select("day, won, moves").eq("user_id", id);
  if (error) throw new Error(error.message);
  return data;
}

describe("rescue-job", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("today's bids are replayed on the server, the first try is kept and rated", async () => {
    const me = await newSignedInPlayer();
    const res = await send({ day: currentDay(), moves: winning }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      won: boolean;
      teamScore: number;
      counted: boolean;
      rating: { rated: boolean; result: number } | null;
    };
    assert.deepEqual(
      { won: body.won, counted: body.counted, rated: body.rating?.rated, result: body.rating?.result },
      { won: true, counted: true, rated: true, result: 1 },
    );
    assert.equal(body.teamScore, rescueTeamScore(best.userRoster, puzzle.pool));
    assert.deepEqual(await triesOf(me.id), [{ day: currentDay(), won: true, moves: winning }]);
  });

  test("a practice rescue is replayed and rated: its first try moves the rating, pays no coins and stays off the board", async () => {
    const me = await newSignedInPlayer();
    const id = practicePuzzleId(0.2468);
    const practice = makeRescuePuzzle(id);
    const line = rescueBestLine(practice);
    assert.ok(line, "every rescue has a winning line");
    const res = await send({ puzzle: id, moves: rescueMoves(line) }, me);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      won: boolean;
      counted: boolean;
      rating: { rated: boolean; result: number; coins?: number };
    };
    assert.deepEqual(
      [body.won, body.counted, body.rating.rated, body.rating.result, body.rating.coins],
      [true, true, true, 1, undefined],
    );
    assert.deepEqual(await triesOf(me.id), [], "practice tries aren't on the day's board");
    const { data, error } = await admin.from("puzzle_attempts").select("puzzle_id").eq("user_id", me.id);
    if (error) throw new Error(error.message);
    assert.deepEqual(data, [{ puzzle_id: `rescue-job:${id}` }]);
  });

  // ── Sad path ────────────────────────────────────────────────────────────────

  test("a second try the same day isn't kept", async () => {
    const me = await newSignedInPlayer();
    await send({ day: currentDay(), moves: passing }, me);
    const res = await send({ day: currentDay(), moves: winning }, me);
    assert.equal(((await res.json()) as { counted: boolean }).counted, false);
    assert.deepEqual(
      (await triesOf(me.id)).map((t) => t.won),
      [false],
    );
  });

  test("another day's rescue is refused", async () => {
    const me = await newSignedInPlayer();
    const res = await send({ day: "2026-01-01", moves: winning }, me);
    assert.equal(res.status, 409);
  });

  // ── Invalid ─────────────────────────────────────────────────────────────────

  test("signed out is refused", async () => {
    assert.equal((await send({ day: currentDay(), moves: winning }, null)).status, 401);
  });

  test("bids that don't finish today's draft, or aren't bids, are refused", async () => {
    const me = await newSignedInPlayer();
    for (const moves of [winning.slice(0, -1), [...winning, 0], [99], [-2], "1,2", [1.5], Array(40).fill(0)]) {
      const res = await send({ day: currentDay(), moves }, me);
      assert.equal(res.status, 400, JSON.stringify(moves));
    }
    assert.deepEqual(await triesOf(me.id), []);
  });
});
