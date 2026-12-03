/**
 * Journey: playing Blacktop (3v3, $15 each, one game to 21) against the CPU.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Blacktop plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/blacktop?category=modern-day"),
    "Blacktop",
    /^✓ Game saved$/,
    "blacktop",
  );
  // One game, so the headline is its score ("YOU WIN 21-17") and the row's series is 1-0.
  const game = await assertSavedAsShown(g, { mode: "blacktop", category: "modern-day", seriesResult: "1-0" });
  assert.equal(game.user_roster.length, 3);
  assert.deepEqual(
    [game.series_log[0].user_score, game.series_log[0].cpu_score],
    g.played.score,
    `screen said "${g.played.headline}"`,
  );
  await g.jp.context.close();
});

test("Blacktop with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/blacktop?category=no-such-pool"), "Blacktop 3v3");
});
