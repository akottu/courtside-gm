/**
 * Journey: playing You Cut, I Choose against the CPU: no money, one side splits ten players
 * into two teams, the other takes one. A signed-in player, with the mode open, plays to the
 * result (cutting or choosing, as the coin flip says) and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened You Cut, I Choose cuts or chooses to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/cut-and-choose?category=modern-day"),
    "You Cut, I Choose",
    /^✓ Game saved$/,
    "cut-and-choose",
  );
  assert.equal(g.played.cuts + g.played.chosen, 1, "either a split or a choice");
  assert.equal(g.played.bids, 0, "nobody bids");
  const game = await assertSavedAsShown(g, { mode: "cut-and-choose", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("You Cut, I Choose with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/cut-and-choose?category=no-such-pool"), "You Cut, I Choose");
});
