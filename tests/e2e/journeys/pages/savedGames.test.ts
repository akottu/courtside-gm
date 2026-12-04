/**
 * Journey: pages for one saved thing, opened from a link. /game/<id> replays a
 * saved game's result (its owner gets "Run it back"; anyone else sees it as the
 * owner's game). /challenge/<id> shows a "beat my lineup" challenge (others can
 * accept it; its maker can only share it). Unknown ids get the page's own
 * "not found" message.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { localProfileNamed, uniqueTag } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, visitorPage } from "../../../helpers/journey";
import {
  challengeBy,
  playerId,
  savedGameOf,
  savedRosterNames,
  settledName,
  uniqueAccountName,
  textOf,
  uniqueName,
  visitorOn,
} from "../../../helpers/journeyPages";

const browser = useBrowser();

test("/game/<id> shows its owner their saved result, their lineup and Run it back", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Saver GM`);
  const id = await savedGameOf(playerId(jp));
  await jp.page.goto(appUrl(`/game/${id}`));
  await jp.page.getByText(/^YOU WIN THE SERIES 4-2!?$/).waitFor();
  const text = await textOf(jp);
  for (const name of savedRosterNames()) assert.ok(text.includes(name), `lineup shows ${name}`);
  await jp.page.getByRole("button", { name: "Run it back" }).waitFor();
  assertNoPageErrors(jp, "/game/<id> owner");
  await jp.context.close();
});

test("/game/<id> of someone else's game shows it as theirs, with no Run it back", async () => {
  const owner = uniqueName("Owner GM");
  const ownerId = await localProfileNamed(owner);
  const id = await savedGameOf(ownerId, { user_won: false, series_result: "4-3" });
  const jp = await visitorOn(browser(), `/game/${id}`);
  await jp.page.getByText(`${owner.toUpperCase()} LOSES THE SERIES 3-4`).waitFor();
  await jp.page.getByText(`${owner}'s Squad`).first().waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Run it back" }).count(), 0);
  assertNoPageErrors(jp, "/game/<id> visitor");
  await jp.context.close();
});

test("/game/<unknown id> says the game isn't found", async () => {
  const jp = await visitorOn(browser(), "/game/00000000-0000-4000-8000-000000000000");
  await jp.page.getByRole("heading", { name: "Game not found" }).waitFor();
  assertNoPageErrors(jp, "/game/<unknown>");
  await jp.context.close();
});

test(
  "/game/<malformed id> says the game isn't found, not that the connection failed",
  { todo: "violations.md: a malformed /game/<id> reads as a connection failure" },
  async () => {
    const jp = await visitorPage(browser());
    // Today the database refuses "not-a-uuid" as a uuid, and the page shows
    // "Couldn't load this game · Check your connection" instead.
    jp.page.setDefaultTimeout(15_000);
    await jp.page.goto(appUrl("/game/not-a-uuid"));
    await jp.page.getByRole("heading", { name: "Game not found" }).waitFor();
    assertNoPageErrors(jp, "/game/<malformed>");
    await jp.context.close();
  },
);

test("/challenge/<id> shows a visitor who challenged them, their result, and Accept Challenge", async () => {
  const creator = uniqueName("Challenger GM");
  const creatorId = await localProfileNamed(creator);
  const id = await challengeBy(creatorId, creator);
  const jp = await visitorOn(browser(), `/challenge/${id}`);
  await jp.page.getByRole("heading", { level: 1, name: creator }).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, /challenged you/);
  assert.match(text, /71\.5/);
  assert.match(text, /W 4-1/);
  await jp.page.getByRole("button", { name: "Accept Challenge" }).click();
  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("beatMyLineup") === id);
  assertNoPageErrors(jp, "/challenge/<id>");
  await jp.context.close();
});

test("/challenge/<id> opened by its own maker offers the link to share, not Accept Challenge", async () => {
  const jp = await signedInPage(browser(), uniqueAccountName());
  const id = await challengeBy(playerId(jp), await settledName(playerId(jp)));
  await jp.page.goto(appUrl(`/challenge/${id}`));
  await jp.page.getByText("This is your own challenge. Share the link!").waitFor();
  await jp.page.getByRole("button", { name: /Copy challenge link/ }).waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Accept Challenge" }).count(), 0);
  assertNoPageErrors(jp, "/challenge/<own id>");
  await jp.context.close();
});

test("/challenge/<unknown or malformed id> says the challenge isn't found", async () => {
  for (const id of ["00000000-0000-4000-8000-000000000000", "not-a-uuid"]) {
    const jp = await visitorPage(browser());
    await jp.page.goto(appUrl(`/challenge/${id}`));
    await jp.page.getByRole("heading", { name: "Challenge not found" }).waitFor();
    assertNoPageErrors(jp, `/challenge/${id}`);
    await jp.context.close();
  }
});
