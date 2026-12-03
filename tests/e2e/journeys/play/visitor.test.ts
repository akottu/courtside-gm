/**
 * Journey: a signed-out visitor plays a CPU game to its result. The game is
 * playable, the result screen asks them to sign in to save, and nothing is
 * saved: no game insert and no rewards request leaves the page.
 *
 * Three pages, not all thirteen: the standard draft (/draft → /results, saved
 * by GameSaveIndicator), Blacktop (the quickest game saved by
 * ModeSaveIndicator, which every alternative mode uses the same way) and
 * Sealed List (the one mode with its own screens instead of the draft board).
 * The other modes differ from Blacktop only in the draft, which their own
 * files play signed in.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser, visitorPage, type JourneyPage } from "../../../helpers/journey";
import { playToResult } from "../../../helpers/playDraft";

const browser = useBrowser();

/** Every request that would save a game or pay for one: inserts into games, the rewards route. */
function watchSaves(jp: JourneyPage): string[] {
  const saves: string[] = [];
  jp.page.on("request", (r) => {
    const url = r.url();
    if ((r.method() === "POST" && /\/rest\/v1\/games(\?|$)/.test(url)) || url.includes("/api/games/rewards")) {
      saves.push(`${r.method()} ${url}`);
    }
  });
  return saves;
}

async function visitorPlays(url: string, label: string) {
  const jp = await visitorPage(browser());
  const saves = watchSaves(jp);
  await jp.page.goto(url);
  const played = await playToResult(jp, label);
  await jp.page.getByText("Sign in to save your games", { exact: true }).waitFor();
  // Give a save that was going to happen time to go out (a signed-in save starts as soon as the result shows).
  await jp.page.waitForTimeout(3_000);
  assert.equal(await jp.page.getByText(/Game saved/).count(), 0);
  assert.deepEqual(saves, [], "a visitor's game was sent to be saved");
  assertNoPageErrors(jp, label);
  await jp.context.close();
  return played;
}

test("a visitor plays a standard draft to /results, is asked to sign in to save, and nothing is saved", async () => {
  const played = await visitorPlays(appUrl("/draft?category=modern-day"), "Visitor standard draft");
  assert.match(played.headline, /^YOU (WIN|LOSE) THE SERIES /);
});

test("a visitor plays Blacktop to its result, is asked to sign in to save, and nothing is saved", async () => {
  await visitorPlays(appUrl("/blacktop?category=modern-day"), "Visitor Blacktop");
});

test("a visitor plays Sealed List to its result, is asked to sign in to save, and nothing is saved", async () => {
  const played = await visitorPlays(appUrl("/sealed-list?category=modern-day"), "Visitor Sealed List");
  assert.ok(played.sealedListLockedIn);
});
