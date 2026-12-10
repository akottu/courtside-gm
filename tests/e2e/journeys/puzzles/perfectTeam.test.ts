/**
 * Journey: Perfect Team (/perfect-team). A player picks five within the budget
 * and locks them in; the board shows how close they got to the best team and,
 * signed in, the first try is rated on the server (POST /api/perfect-team/attempt)
 * and the result shown under it. "Next puzzle" asks the server for one near the
 * player's rating (POST /api/perfect-team/next). The page isn't behind a mode
 * unlock.
 *
 * Paths: a signed-in first try is rated and stored as shown, and Next puzzle
 * opens a rated pool puzzle (happy); a puzzle already tried, a retry on the
 * page, and a visitor's try aren't rated (sad); a ?puzzle= that isn't a puzzle
 * (made up, a day still to come, an unknown pool) opens today's puzzle (invalid).
 *
 * Each test plays a day's puzzle from a random past date ("d~<date>", which
 * ?puzzle= takes) that nobody has played on this database, so its rows are
 * the test's own. "Today" is the app's real Eastern day.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dailyPuzzleId,
  parsePuzzleId,
  puzzlePlayers,
  puzzleRatingChange,
  type PuzzleRef,
} from "@/domain/modes/perfectPuzzles";
import { viablePools } from "@/domain/players/randomPool";
import { currentDay } from "@/domain/progression/missions";
import { kFor, RATING_START } from "@/domain/pvp/rating";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { playerId, visitorOn } from "../../../helpers/journeyPages";
import {
  attemptedBefore,
  cheapestFive,
  freshDayPuzzle,
  lockIn,
  puzzleState,
  type Puzzle,
} from "../../../helpers/puzzleJourneys";

const browser = useBrowser();
const pageFor = (pz: Puzzle) => appUrl(`/perfect-team?puzzle=${encodeURIComponent(pz.ref.id)}`);
/** The board lists exactly this puzzle's players, in order. */
async function boardShows(jp: JourneyPage, ref: PuzzleRef, what: string): Promise<void> {
  const cards = jp.page.locator("button[aria-pressed]");
  await cards.first().waitFor();
  const shown = await cards.allInnerTexts();
  const names = puzzlePlayers(ref).map((p) => p.player.name);
  assert.equal(shown.length, names.length, what);
  names.forEach((name, i) => assert.ok(shown[i].includes(name), `${what}: card ${i} is ${name}, shows ${shown[i]}`));
}
const idsOf = (five: Puzzle["best"]) => five.map((p) => p.player.id).sort((a, b) => a - b);

// ── Happy path ────────────────────────────────────────────────────────────────

test("a signed-in player's first try with the best five shows a perfect team and a rated win, stored as shown", async () => {
  const pz = await freshDayPuzzle();
  const jp = await signedInPage(browser());
  const me = playerId(jp);
  await jp.page.goto(pageFor(pz));
  // Today's puzzle is timed (the day board breaks ties by time): the clock counts as you play.
  const clock = jp.page.getByRole("timer");
  await clock.waitFor();
  assert.match((await clock.textContent()) ?? "", /^\d+:\d\d$/);
  await lockIn(jp, pz, pz.best);

  await jp.page.getByText("Perfect team!").waitFor();
  // ...and stops at the lock-in.
  const stopped = await clock.textContent();
  await jp.page.waitForTimeout(2_100);
  assert.equal(await clock.textContent(), stopped, "the clock kept running after the lock-in");
  const change = puzzleRatingChange(RATING_START, pz.start, 1, kFor(0));
  await jp.page
    .getByText(`Win against a puzzle rated ${pz.start}. Your puzzle rating: ${RATING_START + change} (+${change})`)
    .waitFor();
  const after = await puzzleState(me, pz.ref.id);
  assert.deepEqual(
    after.attempts.map((a) => ({ picks: [...a.picks].sort((x, y) => x - y), result: a.result })),
    [{ picks: idsOf(pz.best), result: 1 }],
  );
  assert.deepEqual(after.rating, { rating: RATING_START + change, wins: 1, losses: 0 });
  assert.equal(after.puzzle?.plays, 1);
  assertNoPageErrors(jp, "perfect team rated try");
  await jp.context.close();
});

test("after a try, Next puzzle opens a rated pool puzzle the server picked, whose rating is stored", async () => {
  const pz = await freshDayPuzzle();
  const jp = await signedInPage(browser());
  await jp.page.goto(pageFor(pz));
  await lockIn(jp, pz, cheapestFive(pz));
  await jp.page.getByText(/^(Win|Draw|Loss) against a puzzle rated/).waitFor();

  await jp.page.getByRole("button", { name: "Next puzzle" }).click();
  await jp.page.waitForURL((u) => (u.searchParams.get("puzzle") ?? pz.ref.id) !== pz.ref.id);
  const id = new URL(jp.page.url()).searchParams.get("puzzle")!;
  const ref = parsePuzzleId(id, viablePools(), currentDay());
  assert.ok(ref && !ref.daily, `a pool puzzle: ${id}`);
  await jp.page.getByText("Rated puzzle", { exact: true }).waitFor();
  await boardShows(jp, ref, id);
  assert.equal(await jp.page.getByRole("timer").count(), 0, "a pool puzzle isn't timed");
  assert.notEqual((await puzzleState(null, id)).puzzle, null, "the offered puzzle has a stored rating");
  assertNoPageErrors(jp, "next puzzle");
  await jp.context.close();
});

// ── Sad path: valid, not allowed ─────────────────────────────────────────────

test("a puzzle the player has already tried is scored but not rated: the page says so and nothing stored changes", async () => {
  const pz = await freshDayPuzzle();
  const jp = await signedInPage(browser());
  const me = playerId(jp);
  await attemptedBefore(me, pz);
  const before = await puzzleState(me, pz.ref.id);
  await jp.page.goto(pageFor(pz));
  await lockIn(jp, pz, pz.best);

  await jp.page.getByText("Perfect team!").waitFor();
  await jp.page
    .getByText(
      `Only your first try at a puzzle is rated (your rating is ${before.rating?.rating}). This one is rated ${pz.start}.`,
    )
    .waitFor();
  const after = await puzzleState(me, pz.ref.id);
  assert.deepEqual([after.attempts, after.rating], [before.attempts, before.rating]);
  assert.equal(after.puzzle?.plays ?? 0, 0, "the puzzle wasn't played again");
  assertNoPageErrors(jp, "already tried");
  await jp.context.close();
});

test("trying the same puzzle again on the page isn't rated: it says a retry isn't rated and nothing more is stored", async () => {
  const pz = await freshDayPuzzle();
  const jp = await signedInPage(browser());
  const me = playerId(jp);
  await jp.page.goto(pageFor(pz));
  await lockIn(jp, pz, cheapestFive(pz));
  await jp.page.getByText(/^(Win|Draw|Loss) against a puzzle rated/).waitFor();
  const before = await puzzleState(me, pz.ref.id);

  await jp.page.getByRole("button", { name: "Try again" }).click();
  await lockIn(jp, pz, pz.best);
  await jp.page.getByText("Perfect team!").waitFor();
  await jp.page.getByText("A retry isn't rated.").waitFor();
  // Give a stray request time to land before reading what's stored.
  await jp.page.waitForTimeout(1500);
  assert.deepEqual(await puzzleState(me, pz.ref.id), before);
  assertNoPageErrors(jp, "retry");
  await jp.context.close();
});

test("a visitor's try is scored on the page but not rated: it asks them to sign in and the puzzle isn't touched", async () => {
  const pz = await freshDayPuzzle();
  const jp = await visitorOn(browser(), `/perfect-team?puzzle=${encodeURIComponent(pz.ref.id)}`);
  await lockIn(jp, pz, pz.best);
  await jp.page.getByText("Perfect team!").waitFor();
  await jp.page.getByText(/to get a puzzle rating: every puzzle is rated/).waitFor();
  await jp.page.waitForTimeout(1500);
  assert.equal((await puzzleState(null, pz.ref.id)).puzzle, null);
  assertNoPageErrors(jp, "visitor try");
  await jp.context.close();
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a ?puzzle= that isn't a puzzle (made up, a day still to come) or an unknown ?category= opens today's puzzle", async () => {
  const today = parsePuzzleId(dailyPuzzleId(currentDay()), viablePools(), currentDay())!;
  for (const query of ["puzzle=nope", "puzzle=d~2999-01-01", "puzzle=all-stars~999", "category=no-such-pool&n=3"]) {
    const jp = await visitorOn(browser(), `/perfect-team?${query}`);
    await jp.page.getByText("Today's puzzle", { exact: true }).waitFor();
    await boardShows(jp, today, query);
    assertNoPageErrors(jp, query);
    await jp.context.close();
  }
});
