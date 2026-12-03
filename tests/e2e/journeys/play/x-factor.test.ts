/**
 * Journey: playing X-Factor against the CPU: the standard 5-man draft where every player carries a trait that may fire each game.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened X-Factor plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/x-factor?category=modern-day"),
    "X-Factor",
    /^✓ Game saved$/,
    "xfactor",
  );
  const game = await assertSavedAsShown(g, { mode: "xfactor", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("X-Factor with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/x-factor?category=no-such-pool"), "X-Factor");
});
