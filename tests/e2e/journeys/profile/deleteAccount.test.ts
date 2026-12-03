/**
 * Journey: deleting your account from /profile (DeleteAccount: type DELETE,
 * then "Delete my account" posts to /api/account/delete and signs out). The
 * account, its profile and its games are gone, and the player lands on the
 * home page signed out. Cancelling leaves everything; anything but DELETE in
 * the confirmation box keeps the button disabled.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { useLocalStack } from "../../../helpers/localSupabase";
import { assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { gamesOf, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

/** Ending state: whether the sign-in service still has the account. */
async function accountExists(id: string): Promise<boolean> {
  const { data, error } = await useLocalStack().admin.auth.admin.getUserById(id);
  if (error && !/not found/i.test(error.message)) throw new Error(`getUserById: ${error.message}`);
  return Boolean(data.user);
}

/** Opens the confirmation and types `text` into it. */
async function confirmWith(jp: JourneyPage, text: string) {
  await jp.page.getByRole("button", { name: "Delete…" }).click();
  await jp.page.getByRole("textbox", { name: "Type DELETE to confirm" }).fill(text);
  return jp.page.getByRole("button", { name: "Delete my account" });
}

test("a player who confirms with DELETE loses their account, profile and games, and is left signed out on the home page", async () => {
  const { jp, id } = await playerWith(browser(), { wins: 1, path: "/profile" });
  assert.equal((await gamesOf(id)).length, 1);
  const button = await confirmWith(jp, "DELETE");
  await button.click();

  await jp.page.waitForURL((u) => u.pathname === "/" && u.searchParams.get("deleted") === "1");
  await jp.page
    .getByRole("button", { name: /Sign in/ })
    .first()
    .waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Account menu" }).count(), 0);
  assert.equal(await accountExists(id), false, "the account is gone");
  assert.equal(await profileRow(id, "id"), null, "the profile is gone");
  assert.deepEqual(await gamesOf(id), [], "the games are gone");
  // Still signed out after a reload: no session was left behind.
  await jp.page.reload();
  await jp.page
    .getByRole("button", { name: /Sign in/ })
    .first()
    .waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Account menu" }).count(), 0);
  assertNoPageErrors(jp, "delete account");
  await jp.context.close();
});

test("a player who opens the confirmation and cancels keeps their account and stays signed in", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/profile" });
  await confirmWith(jp, "DELETE");
  await jp.page.getByRole("button", { name: "Cancel" }).click();
  await jp.page.getByRole("button", { name: "Delete…" }).waitFor();
  await jp.page.waitForTimeout(1000);
  assert.equal(await accountExists(id), true);
  assert.notEqual(await profileRow(id, "id"), null);
  await jp.page.reload();
  await jp.page.getByRole("button", { name: "Account menu" }).waitFor();
  assertNoPageErrors(jp, "cancel delete");
  await jp.context.close();
});

test("anything but DELETE in the confirmation box keeps the delete button disabled, and the account stays", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/profile" });
  const button = await confirmWith(jp, "delete");
  for (const typed of ["delete", "DELET", "DELETE ME", ""]) {
    await jp.page.getByRole("textbox", { name: "Type DELETE to confirm" }).fill(typed);
    assert.equal(await button.isDisabled(), true, `"${typed}"`);
  }
  await button.click({ force: true });
  await jp.page.waitForTimeout(1000);
  assert.equal(await accountExists(id), true);
  assert.notEqual(await profileRow(id, "id"), null);
  assertNoPageErrors(jp, "wrong confirmation");
  await jp.context.close();
});
