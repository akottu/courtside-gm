/**
 * Journey: playing Nomination against the CPU: the standard 5-man draft where you and the CPU take turns choosing who goes up.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Nomination plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/nomination?category=modern-day"),
    "Nomination",
    /^✓ Game saved$/,
    "nomination",
  );
  const game = await assertSavedAsShown(g, { mode: "nomination", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  assert.ok(g.played.nominations > 0, "the player never nominated anyone");
  await g.jp.context.close();
});

test("Nomination with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/nomination?category=no-such-pool"), "Nomination");
});
