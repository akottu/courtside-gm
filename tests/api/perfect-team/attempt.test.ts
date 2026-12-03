/**
 * Action: a signed-in player sends their five for a Perfect Team puzzle
 * (POST /api/perfect-team/attempt, { puzzleId, picks }). The server checks the
 * five are different players from that puzzle within the budget, scores them
 * against the puzzle's best team, and rates the player's first try at the
 * puzzle (their 'perfect-team' rating one way, the puzzle's the other); later
 * tries are scored only (src/server/perfectPuzzles.ts, record_puzzle_attempt).
 * Runs against the local Supabase stack: real sign-in, real database, the real
 * route.
 *
 * Shared state: a puzzle's rating is one row for everyone. Each test plays a
 * day's puzzle ("d~<date>") from a past date nobody has played on this
 * database, so the puzzle starts at its start rating and is the test's own.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  parsePuzzleId,
  PUZZLE_K,
  puzzlePlayers,
  puzzleRatingChange,
  puzzleStartRating,
  type PuzzleRef,
} from "@/domain/modes/perfectPuzzles";
import { bestTeam, costOf, PERFECT_BUDGET, type PricedPlayer } from "@/domain/modes/perfectTeam";
import { viablePools } from "@/domain/players/randomPool";
import { currentDay } from "@/domain/progression/missions";
import { kFor, RATING_START } from "@/domain/pvp/rating";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/perfect-team/attempt/route"));
});

const attempt = (body: unknown, player: TestPlayer | null) => POST(post("/api/perfect-team/attempt", body, player));
const ids = (picks: PricedPlayer[]) => picks.map((p) => p.player.id);

interface Puzzle {
  ref: PuzzleRef;
  priced: PricedPlayer[];
  best: ReturnType<typeof bestTeam>;
}

/** Starting state: a day's puzzle from a random past date that has no rating row yet (nobody has played it). */
async function freshPuzzle(): Promise<Puzzle> {
  for (let i = 0; i < 20; i++) {
    const day = new Date(Date.UTC(1900, 0, 1) + Math.floor(Math.random() * 45_000) * 86_400_000);
    const ref = parsePuzzleId(`d~${day.toISOString().slice(0, 10)}`, viablePools(), currentDay())!;
    const { data, error } = await admin.from("puzzle_ratings").select("puzzle_id").eq("puzzle_id", ref.id);
    if (error) throw new Error(error.message);
    if (data.length > 0) continue;
    const priced = puzzlePlayers(ref);
    return { ref, priced, best: bestTeam(priced, ref.category) };
  }
  throw new Error("no unplayed puzzle date found");
}

/** The cheapest five: within the budget, and (in these pools) well short of the best team. */
const cheapest = (pz: Puzzle) => [...pz.priced].sort((a, b) => a.price - b.price).slice(0, 5);

/** Ending state: the player's stored attempts, their puzzle rating, and the puzzle's rating row. */
async function stored(userId: string, puzzleId: string) {
  const [attempts, rating, puzzle] = await Promise.all([
    admin.from("puzzle_attempts").select("puzzle_id, picks, result, rating_before").eq("user_id", userId),
    admin.from("ratings").select("rating, wins, losses").eq("user_id", userId).eq("format", "perfect-team"),
    admin.from("puzzle_ratings").select("rating, plays, wins, losses").eq("puzzle_id", puzzleId),
  ]);
  for (const r of [attempts, rating, puzzle]) if (r.error) throw new Error(r.error.message);
  return { attempts: attempts.data!, rating: rating.data![0] ?? null, puzzle: puzzle.data![0] ?? null };
}

describe("perfect-team attempt", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a first try with the best five is scored on the server, rated a win against the puzzle's start rating, and stored", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const start = puzzleStartRating(pz.priced, pz.ref.category, pz.ref.id);
    const res = await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, me);
    assert.equal(res.status, 200);
    const out = (await res.json()) as Record<string, number | boolean>;
    assert.deepEqual(
      [out.rated, out.result, out.score, out.best, out.puzzleRating],
      [true, 1, pz.best.score, pz.best.score, start],
    );
    // A new solver's K, against the puzzle's start rating; the puzzle moves the other way with its own K.
    const change = puzzleRatingChange(RATING_START, start, 1, kFor(0));
    assert.ok(change > 0, `a win raises the rating (${change})`);
    assert.deepEqual([out.change, out.rating], [change, RATING_START + change]);
    const after = await stored(me.id, pz.ref.id);
    assert.deepEqual(after.attempts, [
      { puzzle_id: pz.ref.id, picks: ids(pz.best.picks), result: 1, rating_before: RATING_START },
    ]);
    assert.deepEqual(after.rating, { rating: RATING_START + change, wins: 1, losses: 0 });
    assert.deepEqual(after.puzzle, {
      rating: start - puzzleRatingChange(RATING_START, start, 1, PUZZLE_K),
      plays: 1,
      wins: 1,
      losses: 0,
    });
    assert.ok(after.puzzle.rating < start, `a solved puzzle's rating goes down (${start} → ${after.puzzle.rating})`);
  });

  test("a first try well short of the best is rated a loss: the player's rating falls and the puzzle's rises", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const start = puzzleStartRating(pz.priced, pz.ref.category, pz.ref.id);
    const out = (await (await attempt({ puzzleId: pz.ref.id, picks: ids(cheapest(pz)) }, me)).json()) as Record<
      string,
      number | boolean
    >;
    assert.deepEqual([out.rated, out.result], [true, 0]);
    assert.ok((out.change as number) < 0, `a miss lowers the rating (${out.change})`);
    const after = await stored(me.id, pz.ref.id);
    assert.deepEqual(after.rating, { rating: RATING_START + (out.change as number), wins: 0, losses: 1 });
    assert.ok(after.puzzle.rating > start, `an unsolved puzzle's rating goes up (${start} → ${after.puzzle.rating})`);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a second try at a puzzle is scored but not rated, and changes nothing stored", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    await attempt({ puzzleId: pz.ref.id, picks: ids(cheapest(pz)) }, me);
    const before = await stored(me.id, pz.ref.id);
    const res = await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, me);
    assert.equal(res.status, 200);
    const out = (await res.json()) as Record<string, number | boolean>;
    assert.deepEqual(
      [out.rated, out.result, out.score, out.change, out.rating],
      [false, 1, pz.best.score, 0, before.rating!.rating],
    );
    assert.deepEqual(await stored(me.id, pz.ref.id), before);
  });

  test("a signed-out visitor's five aren't scored (401) and the puzzle isn't touched", async () => {
    const pz = await freshPuzzle();
    assert.equal((await errorOf(await attempt({ puzzleId: pz.ref.id, picks: ids(pz.best.picks) }, null))).status, 401);
    assert.equal((await stored("00000000-0000-0000-0000-000000000000", pz.ref.id)).puzzle, null);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a player from outside the puzzle, the same player twice, or a five over the budget is refused (400) and nothing is stored", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const dearest = [...pz.priced].sort((a, b) => b.price - a.price).slice(0, 5);
    assert.ok(costOf(dearest) > PERFECT_BUDGET, "starting state: the five dearest cost more than the budget");
    const five = ids(cheapest(pz));
    for (const picks of [ids(dearest), [five[0], five[0], five[1], five[2], five[3]], [...five.slice(0, 4), 999_999]])
      assert.deepEqual(await errorOf(await attempt({ puzzleId: pz.ref.id, picks }, me)), {
        status: 400,
        error: "That team isn't five of this puzzle's players within the budget.",
      });
    assert.deepEqual(await stored(me.id, pz.ref.id), { attempts: [], rating: null, puzzle: null });
  });

  test("a puzzle id that isn't a puzzle is refused (400): a number past the pool's puzzles, a day still to come, made-up text", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const picks = ids(cheapest(pz));
    for (const puzzleId of ["all-stars~999", "all-stars~0", "d~2999-01-01", "no-such-pool~1", "nope"])
      assert.deepEqual(
        await errorOf(await attempt({ puzzleId, picks }, me)),
        { status: 400, error: "That isn't a puzzle." },
        puzzleId,
      );
    assert.deepEqual(await errorOf(await attempt({ puzzleId: `d~${"9".repeat(80)}`, picks }, me)), {
      status: 400,
      error: "Bad request.",
    });
    assert.deepEqual((await stored(me.id, pz.ref.id)).attempts, []);
  });

  test(
    "a day's puzzle for a date that doesn't exist is refused (400) and nothing is stored",
    { todo: "violations.md: Perfect Team takes made-up dates as day's puzzles" },
    async () => {
      const me = await newSignedInPlayer();
      // A random past year, so a run where the bug is still there leaves rows nobody else reads.
      const year = String(1000 + Math.floor(Math.random() * 1000));
      for (const puzzleId of [`d~${year}-13-01`, `d~${year}-02-30`, `d~${year}-00-00`]) {
        const ref = parsePuzzleId(puzzleId, viablePools(), currentDay());
        const picks = ref
          ? ids([...puzzlePlayers(ref)].sort((a, b) => a.price - b.price).slice(0, 5))
          : [1, 2, 3, 4, 5];
        assert.deepEqual(
          await errorOf(await attempt({ puzzleId, picks }, me)),
          { status: 400, error: "That isn't a puzzle." },
          puzzleId,
        );
      }
      assert.deepEqual((await stored(me.id, "")).attempts, []);
    },
  );

  test("four picks, six, picks that aren't whole numbers, no puzzle id, or a body that isn't JSON are a 400", async () => {
    const [me, pz] = [await newSignedInPlayer(), await freshPuzzle()];
    const five = ids(cheapest(pz));
    for (const body of [
      { puzzleId: pz.ref.id, picks: five.slice(0, 4) },
      { puzzleId: pz.ref.id, picks: [...five, ids(pz.best.picks).find((id) => !five.includes(id)) ?? 1] },
      { puzzleId: pz.ref.id, picks: ["a", "b", "c", "d", "e"] },
      { puzzleId: pz.ref.id, picks: five.map((id) => id + 0.5) },
      { puzzleId: pz.ref.id, picks: "1,2,3,4,5" },
      { picks: five },
      { puzzleId: 7, picks: five },
      "not json",
    ])
      assert.deepEqual(
        await errorOf(await attempt(body, me)),
        { status: 400, error: "Bad request." },
        JSON.stringify(body),
      );
    assert.deepEqual(await stored(me.id, pz.ref.id), { attempts: [], rating: null, puzzle: null });
  });
});
