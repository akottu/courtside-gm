/**
 * Journey: playing Pick Auction against the CPU: the standard 5-man draft, but each round you bid for the
 * next pick and the winner takes anyone left on the board.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Pick Auction plays it to its result, bidding for picks and choosing: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/pick-auction?category=modern-day"),
    "Pick Auction",
    /^✓ Game saved$/,
    "pick-auction",
  );
  assert.ok(g.played.bids > 0, "bid for picks");
  assert.ok(g.played.picks > 0, "chose a player with a won pick");
  const game = await assertSavedAsShown(g, { mode: "pick-auction", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("Pick Auction with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/pick-auction?category=no-such-pool"), "Pick Auction");
});
