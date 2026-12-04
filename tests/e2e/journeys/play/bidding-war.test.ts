/**
 * Journey: playing Bidding War against the CPU: each player is an open auction, raising $1 in turns until one side drops out.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Bidding War plays it to its result, raising and dropping out in the auctions: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/bidding-war?category=modern-day"),
    "Bidding War",
    /^✓ Game saved$/,
    "bidding-war",
  );
  const game = await assertSavedAsShown(g, { mode: "bidding-war", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  assert.ok(g.played.raises > 0, `raised in the auctions (raise buttons read: ${g.played.raiseLabels.join(" | ")})`);
  await g.jp.context.close();
});

test("Bidding War with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/bidding-war?category=no-such-pool"), "Bidding War");
});
