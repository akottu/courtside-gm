/**
 * Journey: playing Full GM against the CPU: 13-man rosters, $100 each, against an All-Star CPU.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Full GM plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/full-gm?category=modern-day"),
    "Full GM",
    /^✓ Game saved$/,
    "full-gm",
  );
  const game = await assertSavedAsShown(g, { mode: "full-gm", category: "modern-day" });
  assert.equal(game.user_roster.length, 13);
  await g.jp.context.close();
});

test("Full GM with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/full-gm?category=no-such-pool"), "Full GM");
});
