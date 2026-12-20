/**
 * Journey: today's Daily Draft, from the home page's Daily draft card
 * ("Play today's draft" → /draft?daily=<date>) to its result. The game is
 * saved as a daily game (today's theme as its pool, no weekly-challenge week),
 * and it puts the player on the card's live standings (any game since the new
 * board rules, only a win before them). Playing again is
 * allowed: a player already on today's board is offered "Try again", which
 * starts a fresh draft of the same theme. A daily link for another day, or a
 * malformed one, sends the player home without a draft.
 *
 * The clock is the app's real one: everything here is "today" in Eastern
 * time, read with the same dailyTheme() the app uses. A run that straddles
 * midnight Eastern could fail.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, BASE_URL, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { savedGameOf, textOf } from "../../../helpers/journeyPages";
import { playToResult, savedSeriesResult } from "../../../helpers/playDraft";
import { gamesOf, playerWith, todaysDaily } from "../../../helpers/journeyFlows";
import { dailyRanksLosses } from "@/domain/progression/boardLevels";

const browser = useBrowser();

const dailyCard = (jp: JourneyPage) => jp.page.getByRole("region", { name: /^Daily draft/ });

test("a player plays today's Daily Draft from the home page: saved as today's daily, and the game puts them on today's standings", async () => {
  const today = todaysDaily();
  const { jp, id } = await playerWith(browser(), { path: "/" });
  await dailyCard(jp).locator("p").filter({ hasText: today.themeName }).first().waitFor();
  await dailyCard(jp).getByRole("link", { name: "Play today’s draft" }).click();
  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("daily") === today.date);
  const played = await playToResult(jp, "Daily Draft");
  await jp.page.getByText(/^✓ Game saved to your profile$/).waitFor({ timeout: 30_000 });

  const games = await gamesOf(id);
  assert.equal(games.length, 1);
  const [game] = games;
  assert.equal(game.category, today.themeId, "saved with today's theme as its pool");
  assert.equal(game.challenge_week, null, "not a weekly-challenge game");
  assert.equal(game.user_won, played.won, played.headline);
  assert.equal(game.series_result, savedSeriesResult(played.score));

  await jp.page.goto(appUrl("/"));
  const card = dailyCard(jp);
  // Since the new board rules every game is on the board (wins first); before them, only wins were.
  if (played.won || dailyRanksLosses(today.date)) {
    // On the board: "Ranked <place>", the button offers another go, and the standings show the final team
    // score (chemistry in, as the results screen shows it).
    const score = Number(game.user_final_rating ?? game.user_avg_rating).toFixed(1);
    await card.getByText(/Ranked \d+(st|nd|rd|th)/).waitFor();
    await card.getByRole("link", { name: "Try again" }).waitFor();
    await card.getByRole("button", { name: /Standings/ }).click();
    await card.getByText(score, { exact: true }).first().waitFor();
  } else {
    // Under the old rules only wins counted on the daily board.
    await card.getByRole("link", { name: "Play today’s draft" }).waitFor();
    assert.doesNotMatch(await card.innerText(), /Ranked \d+(st|nd|rd|th)/);
  }
  assertNoPageErrors(jp, "Daily Draft");
  await jp.context.close();
});

test("a player already on today's board is offered Try again, which starts a fresh draft of today's theme", async () => {
  const today = todaysDaily();
  const { jp, id } = await playerWith(browser(), { path: "/" });
  // Starting state: a win in today's Daily Draft, saved just now, on the board by its final team score
  // (chemistry in: 71.5), not the plain average (70).
  await savedGameOf(id, { category: today.themeId, user_avg_rating: 70, user_final_rating: 71.5 });
  await jp.page.reload();
  const card = dailyCard(jp);
  await card.getByText(/Ranked \d+(st|nd|rd|th)/).waitFor();
  await card.getByRole("button", { name: /Standings/ }).click();
  await card.getByText("71.5", { exact: true }).first().waitFor();
  await card.getByRole("link", { name: "Try again" }).click();

  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("daily") === today.date);
  await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
  // The theme's name follows the progress line, after its mark (a jersey or position mark shows as text, e.g. "20").
  const themeName = today.themeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.match(await textOf(jp), new RegExp(`Player 1 of \\d+ (?:\\S+ )?${themeName}`));
  await jp.page
    .getByRole("button", { name: /^Bid \$\d+$|^Pass/ })
    .first()
    .waitFor();
  assert.equal((await gamesOf(id)).length, 1, "the earlier game is untouched");
  assertNoPageErrors(jp, "Try again");
  await jp.context.close();
});

test("a player on today's board shares their rank: their place, the theme, result and power, and a link to play it", async () => {
  const today = todaysDaily();
  const { jp, id } = await playerWith(browser(), { path: "/" });
  await jp.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE_URL });
  // No share sheet, so the share is copied (Chromium on Linux has none; this makes it certain).
  await jp.page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  // Starting state: a 4-2 win in today's Daily Draft with a final team score of 71.5.
  await savedGameOf(id, { category: today.themeId, user_avg_rating: 70, user_final_rating: 71.5 });
  await jp.page.reload();
  const card = dailyCard(jp);
  await card.getByText(/Ranked \d+(st|nd|rd|th)/).waitFor();
  await card.getByRole("button", { name: "Share your rank" }).click();
  await card.getByRole("button", { name: "Copied your rank" }).waitFor();

  const copied = await jp.page.evaluate(() => navigator.clipboard.readText());
  const themeName = today.themeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.match(
    copied,
    new RegExp(`^Ranked \\d+(st|nd|rd|th) on today's Daily Draft \\(${themeName}\\) · W 4-2 · Power 71\\.5`),
  );
  assert.ok(copied.endsWith(`/draft?daily=${today.date}`), copied);
  assertNoPageErrors(jp, "share rank");
  await jp.context.close();
});

test("a Daily Draft link for another day, or a malformed one, sends the player home without a draft", async () => {
  const { jp } = await playerWith(browser(), { path: "/" });
  for (const date of ["2020-01-01", "not-a-date"]) {
    await jp.page.goto(appUrl(`/draft?daily=${date}`));
    await jp.page.waitForURL((u) => u.pathname === "/");
    assert.equal(await jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).count(), 0, date);
  }
  assertNoPageErrors(jp, "other day");
  await jp.context.close();
});
