/**
 * Journey: playing Mystery against the CPU: the standard 5-man draft with the players hidden; hints cost budget.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Mystery plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/mystery?category=modern-day"),
    "Mystery",
    /^✓ Game saved$/,
    "mystery",
  );
  const game = await assertSavedAsShown(g, { mode: "mystery", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  assert.equal(g.played.hints, 1, "the player didn't buy a hint");
  await g.jp.context.close();
});

test("Mystery with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/mystery?category=no-such-pool"), "Mystery");
});
