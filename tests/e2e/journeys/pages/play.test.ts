/**
 * Journey: the pages for choosing a game (/play/cpu, the old /play/friends,
 * /play/online, now New game with Online picked) and the standing competitions (/franchise, /the-cut).
 * Each shows a signed-in player their own options and data;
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

test("a GM's Challenge link (the old /play/friends) opens New game's A friend with that GM in the invite field", async () => {
  const name = uniqueName("Target GM");
  const target = await localProfileNamed(name);
  const jp = await signedInPage(browser(), `${uniqueTag()} Setup GM`);
  await jp.page.goto(appUrl(`/play/friends?challenge=${target}`));
  await jp.page.waitForURL(/\/play\/new\?/);
  assert.equal(new URL(jp.page.url()).searchParams.get("vs"), "friend");
  await jp.page.getByRole("list", { name: "Invited" }).getByText(name).waitFor();
  await jp.page.getByRole("button", { name: `Challenge ${name}` }).waitFor();
  assertNoPageErrors(jp, "challenge link");
  await jp.context.close();
});

test("the old /play/friends sends a visitor to New game's A friend, which asks them to sign in", async () => {
  const jp = await visitorOn(browser(), "/play/friends");
  await jp.page.waitForURL(/\/play\/new\?vs=friend/);
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  assert.equal(await jp.page.getByRole("button", { name: /Create/ }).count(), 0);
  assertNoPageErrors(jp, "/play/friends visitor");
  await jp.context.close();
});

test("New game's A friend with an unknown mode and a malformed challenge id is a plain Standard game, nobody invited", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Odd Link GM`);
  await jp.page.goto(appUrl("/play/new?vs=friend&mode=no-such-mode&challenge=not-a-uuid"));
  await jp.page.getByRole("button", { name: "Create & get a link" }).waitFor();
  assert.match(await textOf(jp, "main"), /Standard · with a friend/);
  assert.equal(await jp.page.getByRole("list", { name: "Invited" }).count(), 0);
  assertNoPageErrors(jp, "friend setup bad params");
  await jp.context.close();
});

test("/play/online opens New game with Online picked, each mode showing the player's own rating", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Rated GM`);
  const { error } = await useLocalStack()
    .admin.from("ratings")
    .insert({ user_id: playerId(jp), format: "blacktop", rating: 1437, wins: 3, losses: 2 });
  assert.equal(error, null);
  await jp.page.goto(appUrl("/play/online"));
  await jp.page.getByRole("heading", { level: 1, name: "New game" }).waitFor();
  assert.match(jp.page.url(), /\/play\/new\?vs=online$/);
  assert.equal(await jp.page.getByRole("radio", { name: /^Online/ }).getAttribute("aria-checked"), "true");
  // The rating sits on its mode's tile, and in the settings once the mode is picked.
  const blacktop = jp.page.getByRole("radio", { name: /^Blacktop/ });
  await blacktop.getByText("1437").waitFor();
  await blacktop.click();
  await jp.page.getByText("Your Blacktop rating").waitFor();
  await jp.page.getByRole("button", { name: "Open a new game instead" }).waitFor();
  assertNoPageErrors(jp, "/play/online");
  await jp.context.close();
});

test("/play/online for a visitor is New game with Online picked, asking to sign in before any search", async () => {
  const jp = await visitorOn(browser(), "/play/online");
  await jp.page.getByRole("heading", { level: 1, name: "New game" }).waitFor();
  assert.equal(await jp.page.getByRole("radio", { name: /^Online/ }).getAttribute("aria-checked"), "true");
  await jp.page.getByRole("button", { name: "Sign in to play" }).waitFor();
  assert.equal(await jp.page.getByRole("button", { name: "Open a new game instead" }).count(), 0);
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
