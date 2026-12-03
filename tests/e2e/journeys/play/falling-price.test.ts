/**
 * Journey: playing Falling Price against the CPU: the standard 5-man draft as a live Dutch auction: the price drops and the first GM to grab a player pays it.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Falling Price plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/falling-price?category=modern-day"),
    "Falling Price",
    /^✓ Game saved$/,
    "falling-price",
  );
  // The first player is grabbed in the countdown, at the opening price: someone on the roster was paid for.
  assert.ok(g.played.grabs > 0, "the player never grabbed anyone");
  assert.ok(
    g.games[0]?.user_roster.some((s) => s.bid_amount > 0),
    "no player on the saved roster was grabbed for a price",
  );
  const game = await assertSavedAsShown(g, { mode: "falling-price", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("Falling Price with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/falling-price?category=no-such-pool"), "Falling Price");
});
