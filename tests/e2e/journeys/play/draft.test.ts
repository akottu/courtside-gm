/**
 * Journey: the standard draft against the CPU (/draft), whose result is the
 * /results screen. A signed-in player plays to the result, the game is saved
 * (and the address becomes the saved game's /game/<id>), with the coins shown
 * added. The page refuses what it can't play: an unknown pool goes home, a pool
 * the player hasn't unlocked goes to the pool picker, and /results with no game
 * just played goes home.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player plays a standard draft to /results: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/draft?category=modern-day"),
    "Standard draft",
    /^✓ Game saved to your profile$/,
  );
  assert.match(g.played.headline, /^YOU (WIN|LOSE) THE SERIES /);
  const game = await assertSavedAsShown(g, { mode: "cpu", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  // Once saved, /results points its address at the saved game.
  await g.jp.page.waitForURL(appUrl(`/game/${game.id}`));
  await g.jp.context.close();
});

test("a standard draft with an unknown pool in the URL sends the player home without starting a draft", async () => {
  const jp = await signedInPage(browser());
  await jp.page.goto(appUrl("/draft?category=no-such-pool"));
  await jp.page.waitForURL(appUrl("/"));
  assert.equal(await jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).count(), 0);
  assertNoPageErrors(jp, "unknown pool");
  await jp.context.close();
});

test("a standard draft in a pool the player hasn't unlocked sends them to the pool picker", async () => {
  // A new player has 0 wins and has bought nothing: "all-decades" is locked (src/domain/progression/poolUnlocks.ts).
  const jp = await signedInPage(browser());
  await jp.page.goto(appUrl("/draft?category=all-decades"));
  await jp.page.waitForURL(appUrl("/play/cpu"));
  assert.equal(await jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).count(), 0);
  assertNoPageErrors(jp, "locked pool");
  await jp.context.close();
});

test("/results with no game just played sends the player home", async () => {
  const jp = await signedInPage(browser());
  await jp.page.goto(appUrl("/results"));
  await jp.page.waitForURL(appUrl("/"));
  assertNoPageErrors(jp, "results without a game");
  await jp.context.close();
});
