/**
 * Journey: changing your GM name in the profile's Customize tab (GmName →
 * AuthContext.setDisplayName). The username is made from the name (lowercase
 * letters and digits), so one action sets both: the header and /u/<username>
 * show the new name. A username someone else has is refused with the app's
 * message; a name under 2 characters is refused; the box holds at most 24.
 *
 * These rules are checked only in the browser (the database takes any name:
 * docs/standards/violations.md, "Profile name and username rules are only
 * checked in the browser"); these tests cover the screen's side.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { localProfileNamed, uniqueTag } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { visitorOn } from "../../../helpers/journeyPages";
import { eventually, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

type Names = { display_name: string; username: string };

/** Opens the rename box in the Customize tab, types `name` and saves. */
async function rename(jp: JourneyPage, name: string): Promise<void> {
  await jp.page.getByRole("tab", { name: "Customize" }).click();
  await jp.page.getByRole("button", { name: "change", exact: true }).click();
  const box = jp.page.getByRole("textbox", { name: "GM name" });
  await box.fill("");
  await box.pressSequentially(name);
  await jp.page.getByRole("button", { name: "Save", exact: true }).click();
}

const accountMenuTitled = (jp: JourneyPage, name: string) =>
  jp.page.locator(`button[aria-label="Account menu"][title=${JSON.stringify(name)}]`);

test("a player renames themselves: name and username are stored, the header shows the name, and /u/<username> finds them", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/profile" });
  const tag = uniqueTag();
  const name = `Hoop ${tag}`;
  await rename(jp, name);

  const stored = await eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => r?.display_name === name,
    "the new name is stored",
  );
  assert.deepEqual(stored, { display_name: name, username: `hoop${tag}` });
  await jp.page.getByRole("textbox", { name: "GM name" }).waitFor({ state: "hidden" });
  await jp.page.getByRole("heading", { level: 1, name }).waitFor();
  await accountMenuTitled(jp, name).waitFor();

  const visitor = await visitorOn(browser(), `/u/hoop${tag}`);
  await visitor.page.getByRole("heading", { level: 1, name }).waitFor();
  assertNoPageErrors(jp, "rename");
  assertNoPageErrors(visitor, "/u/<new username>");
  await visitor.context.close();
  await jp.context.close();
});

test("a name whose username another player has is refused with the app's message, and nothing changes", async () => {
  const tag = uniqueTag();
  await localProfileNamed(`Someone ${tag}`, `taken${tag}`);
  const { jp, id, name } = await playerWith(browser(), { path: "/profile" });
  const before = await profileRow<Names>(id, "display_name, username");
  await rename(jp, `Taken ${tag}`);

  await jp.page.getByText(`taken${tag} already exists! Please try a different username :)`).waitFor();
  assert.deepEqual(await profileRow<Names>(id, "display_name, username"), before);
  await jp.page.reload();
  await accountMenuTitled(jp, name).waitFor();
  assertNoPageErrors(jp, "taken username");
  await jp.context.close();
});

test("a one-character name is refused with 'Pick a name between 2 and 24 characters.' and nothing changes", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/profile" });
  const before = await profileRow<Names>(id, "display_name, username");
  await rename(jp, "Z");
  await jp.page.getByText("Pick a name between 2 and 24 characters.").waitFor();
  // Long enough for a write to land if one were sent.
  await jp.page.waitForTimeout(1000);
  assert.deepEqual(await profileRow<Names>(id, "display_name, username"), before);
  assertNoPageErrors(jp, "too short");
  await jp.context.close();
});

test("a name typed past 24 characters stops at 24: only the first 24 are saved", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/profile" });
  const tag = uniqueTag(); // 11 characters
  const typed = `Longname${tag}XXXXXXXXXXXXXXX`; // 34 characters
  await rename(jp, typed);
  const kept = typed.slice(0, 24);
  const stored = await eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => r?.display_name !== undefined && r.display_name.startsWith("Longname"),
    "the name is stored",
  );
  assert.deepEqual(stored, { display_name: kept, username: kept.toLowerCase() });
  assertNoPageErrors(jp, "too long");
  await jp.context.close();
});

test("punctuation stays in the GM name but is left out of the username", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/profile" });
  const tag = uniqueTag();
  const name = `Dr. J ${tag}!`;
  await rename(jp, name);
  const stored = await eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => r?.display_name === name,
    "the name is stored",
  );
  assert.deepEqual(stored, { display_name: name, username: `drj${tag}` });
  await jp.page.goto(appUrl(`/u/drj${tag}`));
  await jp.page.getByRole("heading", { level: 1, name }).waitFor();
  assertNoPageErrors(jp, "punctuation");
  await jp.context.close();
});
