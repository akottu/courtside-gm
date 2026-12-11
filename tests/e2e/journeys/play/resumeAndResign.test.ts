/**
 * Journey: a game against the CPU is saved as you go, has to be finished before another starts, and can be
 * resigned. A signed-in player bids once in Blacktop and reloads: the same draft is back, on the same player.
 * Opening another mode says to finish the game first and Resume goes back to it. The white flag resigns it:
 * it's saved as a resigned loss (no coins) and its recap says so.
 *
 * Sad path: opening another mode mid-game doesn't start it (the box above). Invalid input n/a: nothing is typed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser } from "../../../helpers/journey";
import { uniqueTag, useLocalStack } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import { awardsOf } from "../../../helpers/economyApi";

const browser = useBrowser();

/** The draft saved in this browser: how many players have gone, and who is up. */
async function savedDraft(page: import("playwright").Page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("cgm:active-game");
    const g = raw
      ? (JSON.parse(raw) as { draft: { history: unknown[]; currentPlayer: { name: string } | null } })
      : null;
    return g ? { taken: g.draft.history.length, up: g.draft.currentPlayer?.name ?? null } : null;
  });
}

test("a Blacktop draft survives a reload, blocks another mode until it's done, and resigns as a loss", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Resume GM`);
  const { page } = jp;
  await openModes(jp.player!.id, "blacktop", "full-gm");
  await page.goto(appUrl("/blacktop?category=modern-day"));

  // One bid, then wait for the next player to be up (the reveal takes a moment).
  await page.getByRole("button", { name: /^Bid \$\d+$/ }).click();
  let before: Awaited<ReturnType<typeof savedDraft>> = null;
  for (let i = 0; i < 40 && !(before && before.taken >= 1 && before.up); i++) {
    await page.waitForTimeout(250);
    before = await savedDraft(page);
  }
  assert.ok(before && before.taken >= 1 && before.up, `a step was saved: ${JSON.stringify(before)}`);

  // Reload: the same draft, on the same player.
  await page.reload();
  await page.getByText(before.up!, { exact: true }).first().waitFor();
  assert.deepEqual(await savedDraft(page), before);

  // Another mode: finish this one first; Resume goes back.
  await page.goto(appUrl("/full-gm?category=modern-day"));
  const box = page.getByRole("dialog", { name: "Finish your game first" });
  await box.waitFor();
  await box.getByRole("button", { name: /Resume Blacktop/ }).click();
  await page.waitForURL(/\/blacktop/);

  // The white flag: confirm, and the game is saved as a resigned loss that paid nothing.
  await page.getByRole("button", { name: "Resign", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "Resign this game?" });
  await confirm.getByRole("button", { name: "Resign", exact: true }).click();
  await page.waitForURL(/\/game\//, { timeout: 20_000 });
  await page.getByRole("heading", { name: /RESIGNED DURING THE DRAFT/ }).waitFor();

  const { data, error } = await useLocalStack()
    .admin.from("games")
    .select("mode, user_won, resigned")
    .eq("user_id", jp.player!.id);
  assert.equal(error, null);
  assert.deepEqual(data, [{ mode: "blacktop", user_won: false, resigned: true }]);
  assert.deepEqual(await awardsOf(jp.player!.id), []);
  assert.equal(await savedDraft(page), null);
  assertNoPageErrors(jp, "resume and resign");
  await jp.context.close();
});
