/**
 * Journey: playing Snake Draft against the CPU: no money, twelve on the board, picks 1-2-2-2-2-1.
 * A signed-in player, with the mode open, picks to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Snake Draft picks five to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/snake-draft?category=modern-day"),
    "Snake Draft",
    /^✓ Game saved$/,
    "snake-draft",
  );
  assert.equal(g.played.picks, 5, "five picks of your own");
  assert.equal(g.played.bids, 0, "nobody bids");
  const game = await assertSavedAsShown(g, { mode: "snake-draft", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("Snake Draft with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/snake-draft?category=no-such-pool"), "Snake Draft");
});
