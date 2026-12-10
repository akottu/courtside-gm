/**
 * Journey: Higher or Lower (/higher-lower). A player guesses whether the next
 * player is rated higher or lower until a wrong guess ends the run; signed in,
 * the finished run is sent to the server (POST /api/higher-lower), which
 * replays the guesses and stores the streak for the board. Today's run is the
 * same for everyone and counts once a player; ?endless=1 plays endless runs,
 * which all count. The page isn't behind a mode unlock.
 *
 * Paths: today's run and an endless run played to the end are stored as shown
 * (happy); a second try at today's run (already on the board), today's run
 * already finished in this browser, and a visitor's run aren't counted (sad);
 * an ?endless= that isn't "1" plays today's run (invalid).
 *
 * Today's run is worked out here as the app does (dailyRunSeed(currentDay()),
 * the app's real Eastern day), so the test knows the right guesses. A run that
 * straddles midnight Eastern could fail.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyRunSeed, higherLowerRun, replayRun, type Guess } from "@/domain/modes/higherLower";
import { currentDay } from "@/domain/progression/missions";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { playerId, visitorOn } from "../../../helpers/journeyPages";
import { playedTodayOnBoard, runsOf } from "../../../helpers/puzzleJourneys";

const browser = useBrowser();

/** Today's run's guesses: `streak` right ones, then a wrong one. */
function todaysGuesses(streak: number): Guess[] {
  const run = higherLowerRun(dailyRunSeed(currentDay()));
  const right = (i: number): Guess => (run[i + 1].rating > run[i].rating ? "higher" : "lower");
  const guesses = Array.from({ length: streak }, (_, i) => right(i));
  guesses.push(right(streak) === "higher" ? "lower" : "higher");
  return guesses;
}

const button = (jp: JourneyPage, g: Guess) =>
  jp.page.getByRole("button", { name: g === "higher" ? "Higher" : "Lower" });

/** Clicks these guesses in order (each waits out the reveal after a right one), then waits for the run to end. */
async function guess(jp: JourneyPage, guesses: Guess[]): Promise<void> {
  for (const g of guesses) await button(jp, g).click();
  await jp.page.getByText("Run over").waitFor();
}

/** The run's streak on the result (not a row on the day board, which other players share). */
const streakShown = (jp: JourneyPage, n: number) =>
  jp.page.locator("p").filter({ hasText: new RegExp(`^${n} in a row$`) });

// ── Happy path ────────────────────────────────────────────────────────────────

test("a signed-in player plays today's run to a miss: the streak shown is on the board, stored as today's run", async () => {
  const jp = await signedInPage(browser());
  const me = playerId(jp);
  await jp.page.goto(appUrl("/higher-lower"));
  await guess(jp, todaysGuesses(2));

  await streakShown(jp, 2).waitFor();
  await jp.page.getByText("On the board.", { exact: true }).waitFor();
  const day = currentDay();
  assert.deepEqual(await runsOf(me), [{ daily: true, day, seed: dailyRunSeed(day), streak: 2 }]);
  assertNoPageErrors(jp, "today's run");
  await jp.context.close();
});

test("a signed-in player plays an endless run to a miss: the streak shown is the server's replay of the guesses, stored as endless", async () => {
  const jp = await signedInPage(browser());
  const me = playerId(jp);
  await jp.page.goto(appUrl("/higher-lower?endless=1"));
  const sent = jp.page.waitForRequest((r) => r.url().endsWith("/api/higher-lower") && r.method() === "POST");
  const over = jp.page.getByText("Run over");
  const higher = button(jp, "higher");
  // Always "Higher": after each guess, wait out the reveal (the button comes back) or the end.
  while (!(await over.isVisible())) {
    await higher.click();
    await jp.page.waitForFunction(() => {
      const b = Array.from(document.querySelectorAll("button")).find((x) => x.textContent?.includes("Higher"));
      return (document.body.textContent ?? "").includes("Run over") || (b && !b.disabled);
    });
  }
  const body = (await sent).postDataJSON() as { seed: string; guesses: Guess[] };
  assert.ok(body.guesses.every((g) => g === "higher"));
  const streak = replayRun(body.seed, body.guesses)!.streak;

  await jp.page.getByText(`${streak} in a row`).waitFor();
  await jp.page.getByText("On the board.", { exact: true }).waitFor();
  assert.deepEqual(await runsOf(me), [{ daily: false, day: currentDay(), seed: body.seed, streak }]);
  assertNoPageErrors(jp, "endless run");
  await jp.context.close();
});

// ── Sad path: valid, not allowed ─────────────────────────────────────────────

test("today's run played on another device shows as played here: its streak from the account, no way to play again", async () => {
  // Starting state: the account already has today's run (5 in a row), and this browser has never seen it.
  const jp = await signedInPage(browser());
  const me = playerId(jp);
  await playedTodayOnBoard(me, 5);

  // Action: open today's run in this browser.
  await jp.page.goto(appUrl("/higher-lower"));

  // Ending state: the account's run, shown as played; nothing new stored.
  await jp.page.getByText("You've played today's run. A new one comes at midnight Eastern.").waitFor();
  // The result (the day board under it shows the same run too).
  await streakShown(jp, 5).waitFor();
  assert.equal(await button(jp, "higher").count(), 0, "no Higher button");
  assert.deepEqual(
    (await runsOf(me)).map((r) => r.streak),
    [5],
  );
  assertNoPageErrors(jp, "played on another device");
  await jp.context.close();
});

test("today's run already finished in this browser shows its streak and can't be played again", async () => {
  const jp = await signedInPage(browser());
  const me = playerId(jp);
  await jp.context.addInitScript((done: string) => localStorage.setItem("cgm_hl_daily", done), `${currentDay()}:4`);
  await jp.page.goto(appUrl("/higher-lower"));

  await jp.page.getByText("You've played today's run. A new one comes at midnight Eastern.").waitFor();
  await streakShown(jp, 4).waitFor();
  assert.equal(await button(jp, "higher").count(), 0, "no Higher button");
  assert.equal(await button(jp, "lower").count(), 0, "no Lower button");
  assert.deepEqual(await runsOf(me), []);
  assertNoPageErrors(jp, "played today here");
  await jp.context.close();
});

test("a visitor plays today's run to a miss: the streak is shown and they're asked to sign in to put it on the board", async () => {
  const jp = await visitorOn(browser(), "/higher-lower");
  const sent: string[] = [];
  jp.page.on("request", (r) => {
    if (r.url().endsWith("/api/higher-lower")) sent.push(r.url());
  });
  await guess(jp, todaysGuesses(1));
  await streakShown(jp, 1).waitFor();
  await jp.page.getByText("Sign in to put your streaks on the board.").waitFor();
  assert.deepEqual(sent, [], "nothing sent to the board");
  assertNoPageErrors(jp, "visitor run");
  await jp.context.close();
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an ?endless= that isn't 1 plays today's run", async () => {
  const run = higherLowerRun(dailyRunSeed(currentDay()));
  for (const query of ["endless=yes", "endless=0", "endless="]) {
    const jp = await visitorOn(browser(), `/higher-lower?${query}`);
    await jp.page.getByRole("link", { name: "Today's run" }).and(jp.page.locator('[aria-current="page"]')).waitFor();
    // The first card (rated) is today's first player, and today's right guesses play on.
    await jp.page.getByText(run[0].name, { exact: true }).first().waitFor();
    await guess(jp, todaysGuesses(1));
    await streakShown(jp, 1).waitFor();
    assertNoPageErrors(jp, query);
    await jp.context.close();
  }
});
