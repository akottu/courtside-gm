/**
 * Journey: playing Give and Take against the CPU: five pairs, one per position, each shown only when it's up;
 * the higher bid gets the better player of each pair and the other side gets the other one.
 * A player who owns Open Book (the mode it replaced) can play it, plays to the result, and the game is saved
 * with its coins; old /open-book links land on it; an unknown pool in the URL starts the game on a real pool.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { visitorOn } from "../../../helpers/journeyPages";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a player who owned Open Book plays Give and Take to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/give-and-take?category=modern-day"),
    "Give and Take",
    /^✓ Game saved$/,
    "open-book",
  );
  const game = await assertSavedAsShown(g, { mode: "give-and-take", category: "modern-day" });
  // Every pair filled a spot on the roster.
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("the board shows only the pair up now and the four positions still to come, and an old /open-book link lands here", async () => {
  const jp = await visitorOn(browser(), "/open-book?category=modern-day");
  await jp.page.waitForURL((u) => u.pathname === "/give-and-take");
  await jp.page.getByRole("heading", { name: "Pairs so far" }).waitFor();
  await jp.page.getByText("Pair 1 of 5").first().waitFor();
  assert.equal(await jp.page.locator('[aria-labelledby="give-take-h"] li').count(), 1);
  const toCome = await jp.page.getByText(/^Still to come, in a random order:/).innerText();
  assert.equal(toCome.split("\n")[0].split(":")[1].split("·").length, 4, toCome);
  await jp.page.getByText("Win the bid, he’s yours").waitFor();
  await jp.context.close();
});

test("Give and Take with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/give-and-take?category=no-such-pool"), "Give and Take");
});
