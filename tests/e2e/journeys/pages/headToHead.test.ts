/**
 * Journey: the head-to-head game pages, opened from an invite link.
 * /match/<id> is a 1v1 match (its host waits with a join code; an invited
 * player is offered to join; a visitor must sign in first). /group/<id> is a
 * group game (a signed-in player sees the lobby; a visitor can join as a
 * guest). Unknown ids say the match isn't found.
 *
 * Playing a match or group to its result: see the play-and-save journeys.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryName } from "@/domain/simulation/stats";
import { activeMatch } from "../../../helpers/pvp";
import { groupWith } from "../../../helpers/groupApi";
import { localProfileNamed, useLocalStack, uniqueTag } from "../../../helpers/localSupabase";
import { OPEN_POOL, waitingMatch } from "../../../helpers/matchApi";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser } from "../../../helpers/journey";
import { playerId, textOf, uniqueName, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();
const UNKNOWN_IDS = ["00000000-0000-4000-8000-000000000000", "not-a-uuid"];

test("/match/<id> shows its host the waiting room with the join code", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Host GM`);
  const match = await waitingMatch(playerId(jp));
  await jp.page.goto(appUrl(`/match/${match.id}`));
  await jp.page.getByRole("heading", { level: 1, name: "Waiting for an opponent" }).waitFor();
  assert.match(await textOf(jp, "main"), new RegExp(`join code ${match.code}`));
  assert.match(await textOf(jp, "main"), new RegExp(categoryName(OPEN_POOL), "i"));
  await jp.page.getByRole("button", { name: "Cancel" }).waitFor();
  assertNoPageErrors(jp, "/match/<id> host");
  await jp.context.close();
});

test("/match/<id> shows an invited player who challenged them and offers to join", async () => {
  const host = uniqueName("Inviting GM");
  const hostId = await localProfileNamed(host);
  const match = await waitingMatch(hostId, { host_name: host });
  const jp = await signedInPage(browser(), `${uniqueTag()} Invited GM`);
  await jp.page.goto(appUrl(`/match/${match.id}`));
  await jp.page.getByRole("heading", { level: 1, name: `${host} challenged you` }).waitFor();
  await jp.page.getByRole("button", { name: "Join the draft" }).waitFor();
  // The host's own controls aren't offered to the invitee.
  assert.equal(await jp.page.getByRole("button", { name: "Cancel" }).count(), 0);
  assertNoPageErrors(jp, "/match/<id> invitee");
  await jp.context.close();
});

test("/match/<id> asks a visitor to sign in and shows nothing of the match", async () => {
  const host = uniqueName("Secret GM");
  const match = await waitingMatch(await localProfileNamed(host), { host_name: host });
  const jp = await visitorOn(browser(), `/match/${match.id}`);
  await jp.page.getByRole("heading", { level: 1, name: "You’ve been challenged" }).waitFor();
  await jp.page.getByText("Sign in to see the match and join the draft.").waitFor();
  assert.doesNotMatch(await textOf(jp), new RegExp(`${host}|${match.code}`));
  assertNoPageErrors(jp, "/match/<id> visitor");
  await jp.context.close();
});

test("/match/<id> of a match between two other players says it isn't found and shows neither player", async () => {
  const { admin } = useLocalStack();
  const hostId = await localProfileNamed(uniqueName("Busy Host"));
  const guestId = await localProfileNamed(uniqueName("Busy Guest"));
  const match = await waitingMatch(hostId);
  const playing = activeMatch(`page-${match.id}`, OPEN_POOL);
  const { error } = await admin
    .from("matches")
    .update({ status: "active", guest_id: guestId, guest_name: "Busy Guest", state: playing.state, turn: 1 })
    .eq("id", match.id);
  assert.equal(error, null);
  const jp = await signedInPage(browser(), `${uniqueTag()} Outsider GM`);
  await jp.page.goto(appUrl(`/match/${match.id}`));
  await jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
  assert.doesNotMatch(await textOf(jp), /Busy Guest/);
  assertNoPageErrors(jp, "/match/<id> outsider");
  await jp.context.close();
});

test("/match/<unknown or malformed id> says the match isn't found", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Lost GM`);
  for (const id of UNKNOWN_IDS) {
    await jp.page.goto(appUrl(`/match/${id}`));
    await jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
  }
  assertNoPageErrors(jp, "/match/<unknown>");
  await jp.context.close();
});

test("/group/<id> shows a signed-in player the lobby: who's in, the pool and the seats left", async () => {
  const group = await groupWith({ size: 4, status: "waiting", format: "sealed" });
  const jp = await signedInPage(browser(), `${uniqueTag()} Lobby GM`);
  await jp.page.goto(appUrl(`/group/${group.id}`));
  await jp.page.getByRole("heading", { level: 1, name: "1 of 4 GMs in" }).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, /Playoff Run/i);
  assert.match(text, new RegExp(categoryName(OPEN_POOL), "i"));
  assert.match(text, /Host GM/);
  assertNoPageErrors(jp, "/group/<id>");
  await jp.context.close();
});

test("/group/<id> offers a visitor to join as a guest or sign in, not the lobby", async () => {
  const group = await groupWith({ size: 4, status: "waiting", format: "sealed" });
  const jp = await visitorOn(browser(), `/group/${group.id}`);
  await jp.page.getByRole("heading", { level: 1, name: /^You’re invited to/ }).waitFor();
  await jp.page.getByRole("textbox", { name: "Your name" }).waitFor();
  assert.equal(await jp.page.getByRole("heading", { name: "1 of 4 GMs in" }).count(), 0);
  assertNoPageErrors(jp, "/group/<id> visitor");
  await jp.context.close();
});

test("/group/<id> of a draft already underway without the player says it isn't found and shows no seats", async () => {
  const others = [{ id: (await localProfileNamed("Seat Two")) as string, name: "Seat Two" }];
  const group = await groupWith({ size: 2, status: "active", format: "sealed", others });
  const jp = await signedInPage(browser(), `${uniqueTag()} Late GM`);
  await jp.page.goto(appUrl(`/group/${group.id}`));
  await jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
  assert.equal(await jp.page.getByRole("heading", { name: "Submit your sealed list" }).count(), 0);
  assert.doesNotMatch(await textOf(jp), /Seat Two|Host GM/);
  assertNoPageErrors(jp, "/group/<id> late");
  await jp.context.close();
});

test("/group/<unknown or malformed id> says the match isn't found", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Lost Group GM`);
  for (const id of UNKNOWN_IDS) {
    await jp.page.goto(appUrl(`/group/${id}`));
    await jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
  }
  assertNoPageErrors(jp, "/group/<unknown>");
  await jp.context.close();
});
