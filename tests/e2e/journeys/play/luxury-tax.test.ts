/**
 * Journey: playing Luxury Tax against the CPU: the standard 5-man draft where you may spend past $25, up to $50, for a team-score tax.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Luxury Tax plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/luxury-tax?category=modern-day"),
    "Luxury Tax",
    /^✓ Game saved$/,
    "luxury-tax",
  );
  const game = await assertSavedAsShown(g, { mode: "luxury-tax", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("Luxury Tax with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/luxury-tax?category=no-such-pool"), "Luxury Tax");
});
