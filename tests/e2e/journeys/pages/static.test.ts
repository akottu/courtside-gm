/**
 * Journey: the reading pages (/privacy, /terms, /how-to-play, /dev-notes).
 * Each loads for a visitor with its own content and no page error.
 *
 * Happy only: these pages are public and the same for everyone (nothing to
 * refuse or hide), and they read no id, query or input (nothing to get wrong).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEV_NOTES, DEV_NOTES_SEEN_KEY, LATEST_DEV_NOTE_ID } from "@/content/devNotes";
import { LEGAL_UPDATED } from "@/content/site";
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { textOf, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();

test("/privacy shows the privacy policy, its date and what other players can see", async () => {
  const jp = await visitorOn(browser(), "/privacy");
  await jp.page.getByRole("heading", { level: 1, name: "Privacy Policy" }).waitFor();
  await jp.page.getByRole("heading", { name: "What other players can see" }).waitFor();
  assert.match(await textOf(jp, "main"), new RegExp(`Last updated ${LEGAL_UPDATED}`));
  assertNoPageErrors(jp, "/privacy");
  await jp.context.close();
});

test("/terms shows the terms of use, its date and the rules on coins and pools", async () => {
  const jp = await visitorOn(browser(), "/terms");
  await jp.page.getByRole("heading", { level: 1, name: "Terms of Use" }).waitFor();
  await jp.page.getByRole("heading", { name: "Coins, pools and ratings" }).waitFor();
  assert.match(await textOf(jp, "main"), new RegExp(`Last updated ${LEGAL_UPDATED}`));
  assertNoPageErrors(jp, "/terms");
  await jp.context.close();
});

test("/how-to-play explains the rules and links to a draft", async () => {
  const jp = await visitorOn(browser(), "/how-to-play");
  await jp.page.getByRole("heading", { level: 1, name: "How to play Courtside GM" }).waitFor();
  await jp.page.getByRole("heading", { name: "Modes" }).waitFor();
  assert.equal(await jp.page.getByRole("link", { name: "Start a draft" }).getAttribute("href"), "/draft");
  assertNoPageErrors(jp, "/how-to-play");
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
