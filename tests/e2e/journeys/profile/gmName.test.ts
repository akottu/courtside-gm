/**
 * Journey: changing your GM name in the Shop's Style tab (GmName →
 * AuthContext.setDisplayName). The username is made from the name (lowercase
 * letters and digits), so one action sets both: the header and /u/<username>
 * show the new name. A username someone else has is refused with the app's
 * message; a name under 2 characters is refused; the box holds at most 24.
 *
 * A new player's GM name starts as the short form of their sign-in name
 * ("Clash Smith" → "clashs"); when another player already has that username,
 * they're asked to choose one (decided 2026-12-03) rather than left without one.
 *
 * These rules are checked only in the browser (the database takes any name:
 * docs/standards/violations.md, "Profile name and username rules are only
 * checked in the browser"); these tests cover the screen's side.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { localProfileNamed, uniqueTag } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { playerId, visitorOn } from "../../../helpers/journeyPages";
import { eventually, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

type Names = { display_name: string; username: string };

/** Opens the rename box in the Shop's Style tab (where the player starts), types `name` and saves. */
async function rename(jp: JourneyPage, name: string): Promise<void> {
  await jp.page.getByRole("button", { name: "change", exact: true }).click();
  const box = jp.page.getByRole("textbox", { name: "GM name" });
  await box.fill("");
  await box.pressSequentially(name);
  await jp.page.getByRole("button", { name: "Save", exact: true }).click();
}

const accountMenuTitled = (jp: JourneyPage, name: string) =>
  jp.page.locator(`button[aria-label="Account menu"][title=${JSON.stringify(name)}]`);

test("a player renames themselves: name and username are stored, the header shows the name, and /u/<username> finds them", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/shop?tab=style" });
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
  await jp.page.goto(appUrl("/profile"));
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
  const { jp, id, name } = await playerWith(browser(), { path: "/shop?tab=style" });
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
  const { jp, id } = await playerWith(browser(), { path: "/shop?tab=style" });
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
  const { jp, id } = await playerWith(browser(), { path: "/shop?tab=style" });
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
  const { jp, id } = await playerWith(browser(), { path: "/shop?tab=style" });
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

test("a new player whose short GM name another player has is asked to choose one, and the one they choose is stored", async () => {
  const tag = uniqueTag();
  // The sign-in name "Clash<tag> Smith" makes the username "clash<tag>s".
  await localProfileNamed(`Someone ${tag}`, `clash${tag}s`);
  const jp = await signedInPage(browser(), `Clash${tag} Smith`);
  const id = playerId(jp);
  await jp.page.goto(appUrl("/"));

  const dialog = jp.page.getByRole("dialog", { name: "Choose your GM name" });
  await dialog.getByText(`Another player already has clash${tag}s.`).waitFor();
  const box = dialog.getByRole("textbox", { name: "GM name" });
  await box.fill(`Fresh ${tag}`);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });

  const stored = await eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => r?.username === `fresh${tag}`,
    "the chosen name is stored",
  );
  assert.deepEqual(stored, { display_name: `Fresh ${tag}`, username: `fresh${tag}` });
  await accountMenuTitled(jp, `Fresh ${tag}`).waitFor();
  assertNoPageErrors(jp, "taken GM name");
  await jp.context.close();
});

test("a new player whose short GM name is free isn't asked: it becomes their name", async () => {
  const tag = uniqueTag();
  const jp = await signedInPage(browser(), `Clear${tag} Jones`);
  const id = playerId(jp);
  await jp.page.goto(appUrl("/"));
  const stored = await eventually(
    () => profileRow<Names>(id, "display_name, username"),
    (r) => r?.username === `clear${tag}j`,
    "the short name is stored",
  );
  assert.deepEqual(stored, { display_name: `clear${tag}j`, username: `clear${tag}j` });
  assert.equal(await jp.page.getByRole("dialog", { name: "Choose your GM name" }).count(), 0);
  assertNoPageErrors(jp, "free GM name");
  await jp.context.close();
});

test("in the choose-a-name box, a one-character name or another taken one is refused and the box stays; Later closes it", async () => {
  const tag = uniqueTag();
  await localProfileNamed(`Someone ${tag}`, `clash${tag}s`);
  await localProfileNamed(`Other ${tag}`, `other${tag}`);
  const jp = await signedInPage(browser(), `Clash${tag} Smith`);
  const id = playerId(jp);
  await jp.page.goto(appUrl("/"));
  const dialog = jp.page.getByRole("dialog", { name: "Choose your GM name" });
  const box = dialog.getByRole("textbox", { name: "GM name" });
  const save = dialog.getByRole("button", { name: "Save", exact: true });

  await box.fill("Z");
  await save.click();
  await dialog.getByText("Pick a name between 2 and 24 characters.").waitFor();
  await box.fill(`Other ${tag}`);
  await save.click();
  await dialog.getByText(`other${tag} already exists! Please try a different username :)`).waitFor();
  assert.equal((await profileRow<Names>(id, "display_name, username"))?.username, null, "no username yet");

  await dialog.getByRole("button", { name: "Later" }).click();
  await dialog.waitFor({ state: "hidden" });
  assertNoPageErrors(jp, "choose a name refused");
  await jp.context.close();
});
