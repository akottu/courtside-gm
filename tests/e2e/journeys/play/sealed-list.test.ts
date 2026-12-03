/**
 * Journey: playing Sealed List against the CPU: the standard 5-man, $25 draft,
 * but each side hands in a bid (or pass) on every player before it starts, then
 * the lists play out pick by pick. A signed-in player fills in the list, locks
 * it in, skips the play-out to the result, and the game is saved with its coins;
 * an unknown pool in the URL starts the list on a real pool instead.
 * The signed-out visitor's game: tests/e2e/journeys/play/visitor.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser, visitorPage } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn, POOL_NAMES } from "../../../helpers/playDraft";

const browser = useBrowser();

test("a signed-in player plays Sealed List to its result: one game saved as shown, and the coins shown added", async () => {
  const g = await playSignedIn(browser(), appUrl("/sealed-list?category=modern-day"), "Sealed List", /^✓ Game saved$/);
  assert.ok(g.played.sealedListLockedIn, "the list was never locked in");
  const game = await assertSavedAsShown(g, { mode: "sealed-list", category: "modern-day" });
  assert.equal(game.user_roster.length, 5);
  await g.jp.context.close();
});

test("Sealed List with an unknown pool in the URL opens the list on a real pool", async () => {
  const jp = await visitorPage(browser());
  const url = appUrl("/sealed-list?category=no-such-pool");
  await jp.page.goto(url);
  await jp.page.getByRole("button", { name: "Lock in my list" }).waitFor();
  // The list's heading is the pool's label: its mark, then its name.
  const label = (await jp.page.getByRole("heading", { level: 1 }).textContent())?.trim() ?? "";
  assert.ok(
    POOL_NAMES.some((n) => label.endsWith(n)),
    `"${label}" doesn't end in a pool name`,
  );
  assert.ok((await jp.page.getByRole("textbox", { name: /^Bid on / }).count()) >= 10, "the list has too few players");
  assert.equal(jp.page.url(), url);
  assertNoPageErrors(jp, "sealed list with an unknown pool");
  await jp.context.close();
});
