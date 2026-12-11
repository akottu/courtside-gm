/**
 * Journey: profile pages. /profile is the signed-in player's own page (name,
 * coins, record and account settings); /profile/<id> and /u/<username> are any
 * player's public card (name, record, recent games) with none of the account
 * settings; unknown players get the page's own "not found" message.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { localProfileNamed, uniqueTag } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, visitorPage } from "../../../helpers/journey";
import {
  playerId,
  savedGameOf,
  setProfile,
  settledName,
  uniqueAccountName,
  textOf,
  uniqueName,
  visitorOn,
} from "../../../helpers/journeyPages";

const browser = useBrowser();

test("/profile shows the signed-in player their name, coins, saved games and account settings", async () => {
  const jp = await signedInPage(browser(), uniqueAccountName());
  const name = await settledName(playerId(jp));
  await setProfile(playerId(jp), { coins: 4321 });
  await savedGameOf(playerId(jp));
  await jp.page.goto(appUrl("/profile"));
  await jp.page.getByRole("heading", { level: 1, name }).waitFor();
  await jp.page.getByText("1 game vs CPU").waitFor();
  await jp.page.locator(`header a[title="Coins"]`).filter({ hasText: "4,321" }).waitFor();
  // The record tile counts the saved win.
  assert.match(await textOf(jp, "main"), /Record 1-0 100% wins/i);
  await jp.page.getByRole("button", { name: "Delete…" }).waitFor();
  assertNoPageErrors(jp, "/profile");
  await jp.context.close();
});

test("/profile for a visitor asks them to sign in and shows no profile or account settings", async () => {
  const jp = await visitorOn(browser(), "/profile");
  await jp.page.getByRole("heading", { level: 1, name: "Sign in to see your profile" }).waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Delete…" }).count(), 0);
  assert.equal(await jp.page.getByRole("tablist", { name: "Profile" }).count(), 0);
  assertNoPageErrors(jp, "/profile visitor");
  await jp.context.close();
});

test("/profile/<id> shows another player's public card, record and games (each opening its results), but not their coins or account settings", async () => {
  const viewer = await signedInPage(browser(), `${uniqueTag()} Viewer GM`);
  const name = uniqueName("Public GM");
  const other = await localProfileNamed(name);
  await setProfile(other, { coins: 9876 });
  const gameId = await savedGameOf(other, { user_won: false, series_result: "4-1" });
  await viewer.page.goto(appUrl(`/profile/${other}`));
  await viewer.page.getByRole("heading", { level: 1, name }).waitFor();
  await viewer.page.getByRole("heading", { name: "Recent games" }).waitFor();
  // Each game in the list opens its full results, and so does their best team's View series.
  await viewer.page.getByRole("link", { name: "View series" }).waitFor();
  assert.equal(await viewer.page.locator(`a[href="/game/${gameId}"]`).count(), 2);
  const text = await textOf(viewer, "main");
  assert.match(text, /1 game vs CPU/);
  assert.match(text, /Record 0-1 0% wins/i);
  assert.doesNotMatch(text, /9,876|9876/);
  assert.equal(await viewer.page.getByRole("button", { name: "Delete…" }).count(), 0);
  assert.equal(await viewer.page.getByRole("button", { name: "Daily email updates" }).count(), 0);
  assert.equal(await viewer.page.getByRole("link", { name: /Edit profile/ }).count(), 0);
  assertNoPageErrors(viewer, "/profile/<id>");
  await viewer.context.close();
});

test("/u/<username> shows that player's public card to a visitor, at the same address", async () => {
  const name = uniqueName("Handle GM");
  const username = uniqueTag();
  const other = await localProfileNamed(name, username);
  await savedGameOf(other);
  const jp = await visitorOn(browser(), `/u/${username}`);
  await jp.page.getByRole("heading", { level: 1, name }).waitFor();
  await jp.page.getByText("1 game vs CPU").waitFor();
  assert.match(await textOf(jp, "main"), /Record 1-0/i);
  assert.equal(new URL(jp.page.url()).pathname, `/u/${username}`);
  assertNoPageErrors(jp, "/u/<username>");
  await jp.context.close();
});

test("/profile/<id> of a player with a username moves the address to /u/<username>", async () => {
  const name = uniqueName("Moved GM");
  const username = uniqueTag();
  const other = await localProfileNamed(name, username);
  const jp = await visitorOn(browser(), `/profile/${other}`);
  await jp.page.getByRole("heading", { level: 1, name }).waitFor();
  await jp.page.waitForURL((u) => u.pathname === `/u/${username}`);
  assertNoPageErrors(jp, "/profile/<id> → /u/");
  await jp.context.close();
});

test("/u/<unknown username> says no such user", async () => {
  const username = uniqueTag();
  const jp = await visitorOn(browser(), `/u/${username}`);
  await jp.page.getByRole("heading", { name: "User not found" }).waitFor();
  assert.match(await textOf(jp), new RegExp(`No player with the username “${username}” exists`));
  assertNoPageErrors(jp, "/u/<unknown>");
  await jp.context.close();
});

test("/profile/<unknown or malformed id> says the player isn't found", async () => {
  for (const id of ["00000000-0000-4000-8000-000000000000", "not-a-uuid"]) {
    const jp = await visitorPage(browser());
    await jp.page.goto(appUrl(`/profile/${id}`));
    await jp.page.getByRole("heading", { name: "Player not found" }).waitFor();
    assertNoPageErrors(jp, `/profile/${id}`);
    await jp.context.close();
  }
});
