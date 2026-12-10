/**
 * Journey: signing in. A player coming back from Google lands on the site with
 * their session in the URL fragment (the implicit flow); the site shows them
 * signed in and keeps them signed in across pages. A visitor sees the sign-in
 * button; a forged session in the fragment signs no one in.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, visitorPage } from "../../helpers/journey";
import { uniqueTag } from "../../helpers/localSupabase";
import { settledName, uniqueAccountName } from "../../helpers/journeyPages";

const browser = useBrowser();

test("a player back from sign-in is shown signed in, and stays signed in on the next page", async () => {
  // A name of its own: the app's first-load name write fails if the short name is already someone's username.
  const jp = await signedInPage(browser(), uniqueAccountName());
  // The header shows the player's GM name, as stored once the first-load write has settled.
  const name = await settledName(jp.player!.id);
  // Until the profile loads, the header shows the account's full name; then the GM name.
  await jp.page.reload();
  await jp.page.locator(`button[aria-label="Account menu"][title=${JSON.stringify(name)}]`).waitFor();
  await jp.page.getByRole("button", { name: "Account menu" }).click();
  await jp.page.getByRole("menuitem", { name: "Profile", exact: true }).waitFor();
  await jp.page.goto(appUrl("/pools"));
  await jp.page.getByRole("button", { name: "Account menu" }).waitFor();
  assertNoPageErrors(jp, "signed in");
  await jp.context.close();
});

test("signing out from the account menu leaves a visitor, also after a reload", async () => {
  const jp = await signedInPage(browser());
  await jp.page.getByRole("button", { name: "Account menu" }).click();
  await jp.page.getByRole("menuitem", { name: "Sign out" }).click();
  await jp.page
    .getByRole("button", { name: /Sign in/ })
    .first()
    .waitFor();
  await jp.page.reload();
  await jp.page
    .getByRole("button", { name: /Sign in/ })
    .first()
    .waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Account menu" }).count(), 0);
  assertNoPageErrors(jp, "sign out");
  await jp.context.close();
});

test("a brand-new player is welcomed once: they can skip the welcome, and it doesn't come back", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} New GM`, { onboarded: false });
  const welcome = jp.page.getByRole("dialog");
  await welcome.getByRole("button", { name: /Skip/ }).click();
  await welcome.waitFor({ state: "hidden" });
  await jp.page.reload();
  await jp.page.getByRole("button", { name: "Account menu" }).waitFor();
  assert.equal(await jp.page.getByRole("dialog").count(), 0);
  assertNoPageErrors(jp, "welcome");
  await jp.context.close();
});

test("a visitor sees the sign-in button and no account menu", async () => {
  const jp = await visitorPage(browser());
  await jp.page.goto(appUrl("/"));
  await jp.page
    .getByRole("button", { name: /Sign in/ })
    .first()
    .waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Account menu" }).count(), 0);
  assertNoPageErrors(jp, "visitor");
  await jp.context.close();
});

test("a made-up session in the URL signs no one in", async () => {
  const jp = await visitorPage(browser());
  const forged = new URLSearchParams({
    access_token: "not.a.token",
    refresh_token: "nope",
    expires_in: "3600",
    token_type: "bearer",
    type: "magiclink",
  });
  await jp.page.goto(`${appUrl("/")}#${forged}`);
  await jp.page
    .getByRole("button", { name: /Sign in/ })
    .first()
    .waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Account menu" }).count(), 0);
  await jp.context.close();
});
