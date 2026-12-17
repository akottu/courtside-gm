/**
 * Journey: this week's Weekly Challenge, from the home page's Weekly
 * challenge card ("Play" → /draft?challenge=<week>) to its result. The run is
 * saved with the week's mark and pool, the result screen shows the player's
 * place and best try, and the home card shows them on the standings (every
 * try counts, win or loss). A player already on the standings is offered "Try
 * again". Visitors are asked to sign in (the challenge needs an account), and
 * a link to another week sends the player home without a draft.
 *
 * The clock is the app's real one: "this week" is read with the same
 * currentChallenge() the app uses. A run across Sunday midnight Eastern could
 * fail.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { appUrl, assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { savedGameOf, textOf, visitorOn } from "../../../helpers/journeyPages";
import { playToResult, savedSeriesResult } from "../../../helpers/playDraft";
import { gamesOf, playerWith } from "../../../helpers/journeyFlows";

const browser = useBrowser();

const weeklyCard = (jp: JourneyPage) => jp.page.getByRole("region", { name: /^Weekly challenge/ });

test("a player plays this week's challenge from the home page: saved with the week's mark, and shown on the standings", async () => {
  const week = currentChallenge();
  const { jp, id } = await playerWith(browser(), { path: "/" });
  await weeklyCard(jp).getByRole("link", { name: "Play", exact: true }).click();
  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("challenge") === week.week);
  const played = await playToResult(jp, "Weekly challenge");
  const result = savedSeriesResult(played.score);
  await jp.page
    .getByText(new RegExp(`Your best: ${played.won ? "win" : "loss"} ${result}, team [\\d.]+ on try 1 · 1 try total`))
    .waitFor({ timeout: 30_000 });

  const games = await gamesOf(id);
  assert.equal(games.length, 1);
  const [game] = games;
  assert.equal(game.challenge_week, week.week);
  assert.equal(game.category, week.category);
  assert.equal(game.user_won, played.won, played.headline);
  assert.equal(game.series_result, result);

  await jp.page.goto(appUrl("/"));
  const card = weeklyCard(jp);
  await card.getByText(/Ranked \d+(st|nd|rd|th)/).waitFor();
  await card.getByRole("link", { name: "Try again" }).waitFor();
  // The standings show the result from this player's side ("W 4-1", "L 2-4"; saved winner-first).
  const [hi, lo] = result.split("-");
  await card.getByRole("button", { name: /Standings/ }).click();
  await card
    .getByText(played.won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`, { exact: true })
    .first()
    .waitFor();
  assertNoPageErrors(jp, "Weekly challenge");
  await jp.context.close();
});

test("a player already on this week's standings is offered Try again, which starts a fresh run of the week's pool", async () => {
  const week = currentChallenge();
  const { jp, id } = await playerWith(browser(), { path: "/" });
  await savedGameOf(id, { challenge_week: week.week, category: week.category });
  await jp.page.reload();
  await weeklyCard(jp).getByRole("link", { name: "Try again" }).click();
  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("challenge") === week.week);
  await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
  assert.match(await textOf(jp), new RegExp(`Player 1 of \\d+ Weekly Challenge · ${week.categoryName}`));
  assert.equal((await gamesOf(id)).length, 1, "the earlier run is untouched");
  assertNoPageErrors(jp, "Try again");
  await jp.context.close();
});

test("a visitor is asked to sign in to play, and the challenge link sends them home without a draft", async () => {
  const week = currentChallenge();
  const jp = await visitorOn(browser(), "/");
  await weeklyCard(jp).getByRole("button", { name: "Sign in to play" }).waitFor();
  assert.equal(await weeklyCard(jp).getByRole("link", { name: "Play", exact: true }).count(), 0);
  await jp.page.goto(appUrl(`/draft?challenge=${week.week}`));
  await jp.page.waitForURL((u) => u.pathname === "/");
  assert.equal(await jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).count(), 0);
  assertNoPageErrors(jp, "visitor");
  await jp.context.close();
});

test("a challenge link for another week, or a malformed one, sends the player home without a draft", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/" });
  for (const week of ["2020-W01", "not-a-week"]) {
    await jp.page.goto(appUrl(`/draft?challenge=${week}`));
    await jp.page.waitForURL((u) => u.pathname === "/");
    assert.equal(await jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).count(), 0, week);
  }
  assert.deepEqual(await gamesOf(id), []);
  assertNoPageErrors(jp, "other week");
  await jp.context.close();
});
