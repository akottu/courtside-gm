/**
 * Journey: playing One-Man Show against the CPU: the standard 5-man draft, but your best player counts double and the rest half.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened One-Man Show plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/one-man-show?category=modern-day"),
    "One-Man Show",
    /^✓ Game saved$/,
    "one-man-show",
  );
  const game = await assertSavedAsShown(g, { mode: "one-man-show", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("One-Man Show with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/one-man-show?category=no-such-pool"), "One-Man Show");
});
