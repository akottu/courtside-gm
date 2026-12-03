/**
 * Journey: playing Deficit against the CPU: the standard 5-man draft, but one side starts $10-20 against the other's $25 (a coin flip picks which).
 * A signed-in player, with the mode open, plays to the result and the game is saved with its coins;
 * an unknown pool in the URL starts the game on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, startsOnRealPool } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player who has opened Deficit plays it to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(
    browser(),
    appUrl("/deficit?category=modern-day"),
    "Deficit",
    /^✓ Game saved$/,
    "deficit",
  );
  const game = await assertSavedAsShown(g, { mode: "deficit", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  // The banner (still on the result screen) shows both starting budgets; the row keeps $25 plus the player's edge.
  const banner = await g.jp.page
    .getByText(/You start with \$\d+ vs the CPU.s \$\d+/)
    .first()
    .innerText();
  const [, you, cpu] = banner.match(/\$(\d+) vs the CPU.s \$(\d+)/)!.map(Number);
  assert.equal(game.start_budget, 25 + you - cpu, `banner: "${banner}"`);
  await g.jp.context.close();
});

test("Deficit with an unknown pool in the URL starts the game on a real pool", async () => {
  await startsOnRealPool(browser(), appUrl("/deficit?category=no-such-pool"), "Deficit");
});
