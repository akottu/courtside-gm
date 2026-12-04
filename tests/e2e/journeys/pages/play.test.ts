/**
 * Journey: the pages for choosing a game (/play/cpu, /play/friends,
 * /play/online) and the standing competitions (/franchise, /the-cut,
 * /tournament). Each shows a signed-in player their own options and data;
 * each keeps sign-in-only parts from a visitor.
 *
 * Starting and playing a game from these pages: see the play-and-save
 * journeys.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isPoolUnlocked, POOL_CONDITIONS } from "@/domain/progression/poolUnlocks";
import { localProfileNamed, useLocalStack, uniqueTag } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser } from "../../../helpers/journey";
import { playerId, setProfile, textOf, uniqueName, visitorOn } from "../../../helpers/journeyPages";
import { openModes } from "../../../helpers/modes";

const browser = useBrowser();
const unlockedLine = (n: number) => new RegExp(`All pools · ${n} of ${POOL_CONDITIONS.length} unlocked`, "i");

test("/play/cpu counts a pool the player bought among their unlocked pools", async () => {
  const bought = POOL_CONDITIONS.find((c) => !isPoolUnlocked(c.poolId, 0, [], []))!.poolId;
  const expected = POOL_CONDITIONS.filter((c) => isPoolUnlocked(c.poolId, 0, [bought], [])).length;
  assert.ok(expected > 1);
  const jp = await signedInPage(browser(), `${uniqueTag()} Buyer GM`);
  await setProfile(playerId(jp), { purchased_pools: [bought] });
  await jp.page.goto(appUrl("/play/cpu"));
  await jp.page.getByRole("heading", { level: 1, name: "vs CPU" }).waitFor();
  await jp.page.getByText(unlockedLine(expected)).waitFor();
  assertNoPageErrors(jp, "/play/cpu");
  await jp.context.close();
});

test("/play/cpu shows a visitor every mode but only the free pools unlocked", async () => {
  const free = POOL_CONDITIONS.filter((c) => isPoolUnlocked(c.poolId, 0, [], [])).length;
  const jp = await visitorOn(browser(), "/play/cpu");
  await jp.page.getByRole("heading", { level: 1, name: "vs CPU" }).waitFor();
  await jp.page.getByText(unlockedLine(free)).waitFor();
  const text = await textOf(jp, "main");
  for (const mode of ["Standard", "Blacktop", "Full GM", "Gauntlet", "Playoff Run", "The Cut"]) {
    assert.ok(text.includes(mode), `lists ${mode}`);
  }
  assertNoPageErrors(jp, "/play/cpu visitor");
  await jp.context.close();
});

test("/play/friends from a GM's Challenge button sets up a game against that GM", async () => {
  const name = uniqueName("Target GM");
  const target = await localProfileNamed(name);
  const jp = await signedInPage(browser(), `${uniqueTag()} Setup GM`);
  await jp.page.goto(appUrl(`/play/friends?challenge=${target}`));
  await jp.page.getByRole("heading", { level: 1, name: "Custom Game" }).waitFor();
  await jp.page.getByText(name).first().waitFor();
  assertNoPageErrors(jp, "/play/friends");
  await jp.context.close();
});

test("/play/friends asks a visitor to sign in and offers the CPU instead", async () => {
  const jp = await visitorOn(browser(), "/play/friends");
  await jp.page.getByText("Sign in to set up a custom game against a friend or a GM you pick.").waitFor();
  assert.equal(await jp.page.getByRole("link", { name: "Play the CPU" }).getAttribute("href"), "/play/cpu");
  assert.equal(await jp.page.getByRole("button", { name: /Create/ }).count(), 0);
  assertNoPageErrors(jp, "/play/friends visitor");
  await jp.context.close();
});

test("/play/friends with an unknown mode and a malformed challenge id starts a plain Standard setup", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Odd Link GM`);
  await jp.page.goto(appUrl("/play/friends?mode=no-such-mode&challenge=not-a-uuid"));
  await jp.page.getByRole("heading", { level: 1, name: "Custom Game" }).waitFor();
  await jp.page.getByRole("button", { name: /Create & get invite link/ }).waitFor();
  assert.match(await textOf(jp, "main"), /YOUR GAME Mode Standard Opponent Anyone with the link/i);
  assertNoPageErrors(jp, "/play/friends bad params");
  await jp.context.close();
});

test("/play/online shows a signed-in player their own rating in each mode they've played", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Rated GM`);
  const { error } = await useLocalStack()
    .admin.from("ratings")
    .insert({ user_id: playerId(jp), format: "blacktop", rating: 1437, wins: 3, losses: 2 });
  assert.equal(error, null);
  await jp.page.goto(appUrl("/play/online"));
  await jp.page.getByRole("heading", { level: 1, name: "Online" }).waitFor();
  await jp.page.getByRole("heading", { name: "Find a 1v1" }).waitFor();
  await jp.page.getByRole("complementary", { name: "Your ratings" }).getByText("1437").waitFor();
  assertNoPageErrors(jp, "/play/online");
  await jp.context.close();
});

test("/play/online asks a visitor to sign in and offers no 1v1 search", async () => {
  const jp = await visitorOn(browser(), "/play/online");
  await jp.page.getByRole("heading", { level: 1, name: "Online" }).waitFor();
  await jp.page.getByText("Sign in to play online").waitFor();
  assert.equal(await jp.page.getByRole("heading", { name: "Find a 1v1" }).count(), 0);
  assertNoPageErrors(jp, "/play/online visitor");
  await jp.context.close();
});

test("/franchise shows a signed-in player their own front office and roster", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Owner GM`);
  await jp.page.goto(appUrl("/franchise"));
  await jp.page.getByRole("heading", { level: 1, name: "Franchise of the Month" }).waitFor();
  const office = jp.page.getByRole("region", { name: "Your front office" });
  await office.getByText("Money").waitFor();
  assert.match(await office.innerText(), /Team score/i);
  await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
  assertNoPageErrors(jp, "/franchise");
  await jp.context.close();
});

test("/franchise shows a visitor the board but asks them to sign in for a front office", async () => {
  const jp = await visitorOn(browser(), "/franchise");
  await jp.page.getByRole("heading", { level: 1, name: "Franchise of the Month" }).waitFor();
  await jp.page.getByText(/Sign in to get \$\d+ and start claiming/).waitFor();
  await jp.page.getByRole("heading", { name: "The board" }).waitFor();
  assert.equal(await jp.page.getByRole("heading", { name: "Your roster" }).count(), 0);
  assertNoPageErrors(jp, "/franchise visitor");
  await jp.context.close();
});

test("/the-cut offers a signed-in player who has opened The Cut a run against seven CPUs", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Cut GM`);
  await openModes(playerId(jp), "group-gauntlet");
  await jp.page.goto(appUrl("/the-cut"));
  await jp.page.getByRole("heading", { level: 1, name: "The Cut" }).waitFor();
  await jp.page.getByRole("button", { name: "Play vs 7 CPUs" }).waitFor();
  assertNoPageErrors(jp, "/the-cut");
  await jp.context.close();
});

test("/the-cut asks a visitor to sign in before playing", async () => {
  const jp = await visitorOn(browser(), "/the-cut");
  await jp.page.getByRole("heading", { level: 1, name: "The Cut" }).waitFor();
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Play vs 7 CPUs" }).count(), 0);
  assertNoPageErrors(jp, "/the-cut visitor");
  await jp.context.close();
});

test("/tournament gives a signed-in player this week's sealed list to bid on", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Entrant GM`);
  await jp.page.goto(appUrl("/tournament"));
  await jp.page.getByRole("heading", { level: 1, name: "Weekly Tournament" }).waitFor();
  await jp.page.getByText("Bid on every player at once.").waitFor();
  assert.ok((await jp.page.getByRole("button", { name: "PASS" }).count()) >= 5, "a row per player");
  assertNoPageErrors(jp, "/tournament");
  await jp.context.close();
});

test("/tournament asks a visitor to sign in to enter, with no bid list", async () => {
  const jp = await visitorOn(browser(), "/tournament");
  await jp.page.getByRole("heading", { level: 1, name: "Weekly Tournament" }).waitFor();
  await jp.page.getByText("Sign in to enter the tournament").waitFor();
  assert.equal(await jp.page.getByText("Bid on every player at once.").count(), 0);
  assertNoPageErrors(jp, "/tournament visitor");
  await jp.context.close();
});
