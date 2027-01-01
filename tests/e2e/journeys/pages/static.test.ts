/**
 * Journey: the reading pages (/terms with the privacy policy, /rules, /dev-notes), and the old /privacy and
 * /how-to-play addresses, which redirect. Each loads for a visitor with its own content and no page error.
 *
 * Happy only: these pages are public and the same for everyone (nothing to
 * refuse or hide), and they read no id, query or input (nothing to get wrong).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEV_NOTES, DEV_NOTES_SEEN_KEY, LATEST_DEV_NOTE_ID } from "@/content/devNotes";
import { LEGAL_UPDATED } from "@/content/site";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { textOf, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();

test("/terms shows the terms of use and the privacy policy on one page, with its date", async () => {
  const jp = await visitorOn(browser(), "/terms");
  await jp.page.getByRole("heading", { level: 1, name: "Privacy & Terms" }).waitFor();
  await jp.page.getByRole("heading", { name: "Coins, pools and ratings" }).waitFor();
  await jp.page.getByRole("heading", { name: "What other players can see" }).waitFor();
  assert.match(await textOf(jp, "main"), new RegExp(`Last updated ${LEGAL_UPDATED}`));
  assertNoPageErrors(jp, "/terms");
  await jp.context.close();
});

test("the old /privacy and /how-to-play addresses land on the privacy part of /terms and on /rules", async () => {
  const jp = await visitorOn(browser(), "/privacy");
  await jp.page.waitForURL((u) => u.pathname === "/terms" && u.hash === "#privacy");
  await jp.page.getByRole("heading", { name: "Privacy policy" }).waitFor();
  await jp.page.goto(appUrl("/how-to-play"));
  await jp.page.waitForURL((u) => u.pathname === "/rules");
  assertNoPageErrors(jp, "old addresses");
  await jp.context.close();
});

test("/rules explains the game, lists every playable mode and links to a draft", async () => {
  const jp = await visitorOn(browser(), "/rules");
  await jp.page.getByRole("heading", { level: 1, name: "How to play Courtside GM" }).waitFor();
  await jp.page.getByRole("heading", { name: "Modes" }).waitFor();
  assert.equal(await jp.page.getByRole("link", { name: "Start a draft" }).getAttribute("href"), "/draft");
  for (const m of MODE_CATALOG.filter((x) => !x.soon)) {
    assert.ok(await jp.page.getByRole("link", { name: m.name, exact: true }).count(), `${m.name} is listed`);
  }
  assertNoPageErrors(jp, "/rules");
  await jp.context.close();
});

test("/dev-notes shows the latest week's notes and marks them seen", async () => {
  const jp = await visitorOn(browser(), "/dev-notes");
  await jp.page.getByRole("heading", { level: 1, name: "What's new in Courtside GM" }).waitFor();
  await jp.page.getByRole("heading", { name: DEV_NOTES[0].headline }).waitFor();
  assert.match(await textOf(jp, "main"), new RegExp(DEV_NOTES[0].range));
  // Opening the notes clears the home page's unread dot.
  await jp.page.waitForFunction(([key, id]) => localStorage.getItem(key) === id, [
    DEV_NOTES_SEEN_KEY,
    LATEST_DEV_NOTE_ID,
  ] as const);
  assertNoPageErrors(jp, "/dev-notes");
  await jp.context.close();
});
