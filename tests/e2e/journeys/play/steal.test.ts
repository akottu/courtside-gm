/**
 * Journey: playing Steal against the CPU: the standard 5-man draft where, twice, you can take a player the CPU just won, for nothing (the CPU's money is gone).
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Steal plays it to its result, taking the steals on offer: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(browser(), appUrl("/steal?category=modern-day"), "Steal", /^✓ Game saved$/, "steal");
  const game = await assertSavedAsShown(g, { mode: "steal", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  assert.ok(g.played.steals <= 2, `took ${g.played.steals} steals, more than a draft allows`);
  await g.jp.context.close();
});

test("Steal with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/steal?category=no-such-pool"), "Steal");
});
