/**
 * Journey: playing Locker Room against the CPU: the standard 5-man draft where duos, rivals, eras, rings and
 * bargains add power and too many stars cost it. A player who owns Mulligan (the mode it replaced) can play it,
 * sees what the player up would do, plays to the result and the game is saved with its coins; old /mulligan links land
 * on it; an unknown pool in the URL starts the game on a real pool.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { visitorOn } from "../../../helpers/journeyPages";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a player who owned Mulligan plays Locker Room to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/locker-room?category=modern-day"),
    "Locker Room",
    /^✓ Game saved$/,
    "mulligan",
  );
  const game = await assertSavedAsShown(g, { mode: "locker-room", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  // The bonuses are lines on the lineup cards, not a list of their own.
  await g.jp.page.getByRole("heading", { name: "Final lineups" }).waitFor();
  assert.equal(await g.jp.page.getByRole("heading", { name: "Locker room" }).count(), 0);
  await g.jp.context.close();
});

test("the board shows what the player up would do for each side, and an old /mulligan link lands here", async () => {
  const jp = await visitorOn(browser(), "/mulligan?category=modern-day");
  await jp.page.waitForURL((u) => u.pathname === "/locker-room");
  await jp.page.getByRole("heading", { name: "Locker room" }).waitFor();
  await jp.page.getByText(/^You \+ /).waitFor();
  assert.equal(await jp.page.getByText("Yours", { exact: true }).count(), 0, "no list of bonuses beside it");
  await jp.context.close();
});

test("Locker Room with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/locker-room?category=no-such-pool"), "Locker Room");
});
