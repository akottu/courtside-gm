/**
 * Journey: playing Franchise Tag against the CPU: the standard 5-man draft, after each GM tags a player in secret.
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Franchise Tag plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/franchise-tag?category=modern-day"),
    "Franchise Tag",
    /^✓ Game saved$/,
    "franchise-tag",
  );
  assert.equal(g.played.tags, 1, "one tag, before the bidding");
  const game = await assertSavedAsShown(g, { mode: "franchise-tag", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("Franchise Tag with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/franchise-tag?category=no-such-pool"), "Franchise Tag");
});
