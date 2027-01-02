/**
 * Journey: the admin pages (/admin/activity, /admin/analytics, /admin/funnel, /admin/kit).
 * A player listed in `admins` sees each report (and the UI kit); any other signed-in player is
 * refused by the API and sees its error, not the report; a visitor is asked to
 * sign in with the admin account.
 *
 * No invalid path: the pages take no id or query string; the report options
 * they send (range, day, filters) are checked by the API tests
 * (tests/api/admin/).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { localProfileNamed, uniqueTag } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser } from "../../../helpers/journey";
import { makeAdmin, playerId, removeAdmin, savedGameOf, uniqueName, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();

/** Runs `body` on a page signed in as a new admin; the admin row is removed afterwards. */
async function asAdmin(path: string, body: (jp: Awaited<ReturnType<typeof signedInPage>>) => Promise<void>) {
  const jp = await signedInPage(browser(), `${uniqueTag()} Admin GM`);
  await makeAdmin(playerId(jp));
  try {
    await jp.page.goto(appUrl(path));
    await body(jp);
    assertNoPageErrors(jp, path);
  } finally {
    await removeAdmin(playerId(jp));
    await jp.context.close();
  }
}

test("/admin/activity shows an admin the feed of saved games", async () => {
  await asAdmin("/admin/activity", async (jp) => {
    await jp.page.getByRole("heading", { level: 1, name: "Recent activity" }).waitFor();
    await jp.page.getByRole("region", { name: "Games" }).getByRole("listitem").first().waitFor();
    assert.equal(await jp.page.getByText("Not an admin.").count(), 0);
  });
});

test("/admin/activity shows an admin the game a player just saved, linking to its results", async () => {
  const name = uniqueName("Active GM");
  const owner = await localProfileNamed(name);
  // A Story Mode feed, read once before the game is saved and again (Refresh)
  // after: the second read is the same request, so it must come from the database, not
  // from Next's fetch cache. Narrowed to Story Mode so other runs' games can't
  // push this one off the first page.
  await asAdmin("/admin/activity", async (jp) => {
    jp.page.setDefaultTimeout(20_000);
    await jp.page.getByRole("heading", { level: 1, name: "Recent activity" }).waitFor();
    await jp.page.getByRole("region", { name: "Games" }).getByRole("listitem").first().waitFor();
    const storyFeed = jp.page.waitForResponse((r) => r.url().includes("/api/admin/activity") && r.ok());
    await jp.page.getByRole("combobox", { name: "Mode" }).selectOption({ label: "Story Mode" });
    await storyFeed;
    assert.equal(await jp.page.getByRole("region", { name: "Games" }).getByText(name).count(), 0);
    const gameId = await savedGameOf(owner, { mode: "career" });
    await jp.page.getByRole("button", { name: "Refresh" }).click();
    await jp.page.getByRole("region", { name: "Games" }).getByText(name).waitFor();
    // The row opens the game's results.
    await jp.page.getByRole("region", { name: "Games" }).locator(`a[href="/game/${gameId}"]`).waitFor();
  });
});

test("/admin/activity refuses a player once they're removed from the admins", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Former Admin`);
  await makeAdmin(playerId(jp));
  try {
    await jp.page.goto(appUrl("/admin/activity"));
    await jp.page.getByRole("region", { name: "Games" }).getByRole("listitem").first().waitFor();
  } finally {
    await removeAdmin(playerId(jp));
  }
  // The admins lookup is read fresh, so the removed admin is refused on the next load.
  jp.page.setDefaultTimeout(20_000);
  await jp.page.reload();
  await jp.page.getByText("Not an admin.").waitFor();
  assert.equal(await jp.page.getByRole("region", { name: "Games" }).getByRole("listitem").count(), 0);
  await jp.context.close();
});

test("/admin/analytics shows an admin the visitors report", async () => {
  await asAdmin("/admin/analytics", async (jp) => {
    await jp.page.getByRole("heading", { level: 1, name: "Analytics" }).waitFor();
    await jp.page.getByText("Visitors per day").waitFor();
    assert.equal(await jp.page.getByText("Not an admin.").count(), 0);
  });
});

test("/admin/funnel shows an admin the funnel report", async () => {
  await asAdmin("/admin/funnel", async (jp) => {
    await jp.page.getByRole("heading", { level: 1, name: "Funnel" }).waitFor();
    await jp.page.getByText("Drafts by place").waitFor();
    await jp.page.getByText("Finished a draft").waitFor();
  });
});

test("/admin/kit shows an admin every UI kit part, each in its own section", async () => {
  await asAdmin("/admin/kit", async (jp) => {
    await jp.page.getByRole("heading", { level: 1, name: "UI kit" }).waitFor();
    await jp.page.getByRole("region", { name: "Eyebrow" }).waitFor();
    await jp.page.getByRole("region", { name: "IconAction" }).getByRole("button", { name: "Sound on" }).waitFor();
    assert.equal(await jp.page.getByText("Not an admin.").count(), 0);
  });
});

test("/admin/kit tells a signed-in player who isn't an admin, and shows no kit", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Not Admin`);
  await jp.page.goto(appUrl("/admin/kit"));
  await jp.page.getByText("Not an admin.").waitFor();
  assert.equal(await jp.page.getByRole("region", { name: "Eyebrow" }).count(), 0);
  assertNoPageErrors(jp, "/admin/kit non-admin");
  await jp.context.close();
});

for (const [path, reportText] of [
  ["/admin/activity", null],
  ["/admin/analytics", "Visitors per day"],
  ["/admin/funnel", "Drafts by place"],
] as const) {
  test(`${path} refuses a signed-in player who isn't an admin`, async () => {
    const name = uniqueName("Hidden GM");
    if (path === "/admin/activity") await savedGameOf(await localProfileNamed(name));
    const jp = await signedInPage(browser(), `${uniqueTag()} Not Admin`);
    await jp.page.goto(appUrl(path));
    await jp.page.getByText("Not an admin.").waitFor();
    assert.equal(await jp.page.getByText(reportText ?? name).count(), 0);
    assertNoPageErrors(jp, `${path} non-admin`);
    await jp.context.close();
  });
}

test("/admin/* asks a visitor to sign in with the admin account", async () => {
  for (const path of ["/admin/activity", "/admin/analytics", "/admin/funnel", "/admin/kit"]) {
    const jp = await visitorOn(browser(), path);
    await jp.page.getByText("Sign in with the admin account to see this.").waitFor();
    assertNoPageErrors(jp, `${path} visitor`);
    await jp.context.close();
  }
});
