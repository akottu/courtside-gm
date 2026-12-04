/**
 * Journey: finding a pool by searching for it, then starting a game in it.
 * Two search boxes do this:
 *  - /play/cpu's "Search pools or players" (src/app/(site)/play/cpu/page.tsx)
 *    matches a pool's name, description or id, and from 3 letters on the
 *    names of the players in it (poolHasPlayer, src/domain/players/pools.ts:
 *    tests/unit/players/poolHasPlayer). No match says "No pools match".
 *  - Custom Game's pool picker on /play/friends
 *    (src/components/play/PoolPicker.tsx) matches only the pools the player
 *    has unlocked, by name or id. No match leaves it empty. Its player owns
 *    two pools (Modern Day, and Fan Favorites bought), so a search has
 *    something to leave out.
 * Both ignore case and the spaces around the search, and read punctuation as
 * text.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Locator } from "playwright";
import { getPool } from "@/domain/players/pools";
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { useLocalStack, uniqueTag } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { playerId, setProfile, textOf, visitorOn } from "../../../helpers/journeyPages";

const browser = useBrowser();
/** The one pool a new player or a visitor has open (src/domain/progression/poolUnlocks.ts). */
const OPEN = "modern-day";
const OPEN_NAME = poolDisplayInfo(OPEN).name;
/** A pool a new player hasn't unlocked (it needs wins). */
const LOCKED_NAME = poolDisplayInfo("hall-of-fame").name;

// ── /play/cpu ───────────────────────────────────────────────────────────────

/** /play/cpu's "All pools" section, searched for `text`. */
async function searchCpu(jp: JourneyPage, text: string) {
  await jp.page.getByRole("heading", { level: 1, name: "vs CPU" }).waitFor();
  const section = jp.page.getByRole("region", { name: /^All pools/ });
  await section.getByRole("searchbox", { name: "Search pools or players" }).fill(text);
  return section;
}
/** Every pool tile shown in the section (each has a "Players in <pool>" button). */
const tileNames = async (section: Locator) =>
  (await section
    .getByRole("button", { name: /^Players in / })
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.replace(/^Players in /, "")))) as string[];

/** Starting a game from a tile: the link to the pool's draft, then the draft's first player. */
async function startsDraftIn(jp: JourneyPage, section: Locator, poolId: string) {
  const name = poolDisplayInfo(poolId).name;
  await section.getByRole("link", { name: new RegExp(name) }).click();
  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("category") === poolId);
  await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
  assert.match(await textOf(jp), new RegExp(`Player 1 of \\d+ ${name}`));
}

test("/play/cpu: searching a pool's name shows that pool only, and its tile starts a draft in it", async () => {
  const jp = await visitorOn(browser(), "/play/cpu");

  const section = await searchCpu(jp, OPEN_NAME);

  assert.deepEqual(await tileNames(section), [OPEN_NAME]);
  await startsDraftIn(jp, section, OPEN);
  assertNoPageErrors(jp, "search by pool name");
  await jp.context.close();
});

test("/play/cpu: searching a player's last name shows exactly the pools he's in, and one starts a draft", async () => {
  // No pool's name, description or id says "Wembanyama": every tile is there for him.
  const his = POOL_GROUPS.flatMap((g) => g.pools).filter((id) =>
    getPool(id).some((p) => p.name === "Victor Wembanyama"),
  );
  assert.ok(his.includes(OPEN) && his.length > 1, "fixture: he's in Modern Day and other pools");
  const jp = await visitorOn(browser(), "/play/cpu");

  const section = await searchCpu(jp, "Wembanyama");

  assert.deepEqual((await tileNames(section)).sort(), his.map((id) => poolDisplayInfo(id).name).sort());
  await startsDraftIn(jp, section, OPEN);
  assertNoPageErrors(jp, "search by player");
  await jp.context.close();
});

test("/play/cpu: a search nothing matches says so and shows no pools", async () => {
  const jp = await visitorOn(browser(), "/play/cpu");

  const section = await searchCpu(jp, "zzqx");

  await section.getByText("No pools match “zzqx”").waitFor();
  assert.deepEqual(await tileNames(section), []);
  assertNoPageErrors(jp, "no match");
  await jp.context.close();
});

test("/play/cpu: a search in odd case with spaces around it finds the pool as if typed plainly", async () => {
  const jp = await visitorOn(browser(), "/play/cpu");

  const section = await searchCpu(jp, "   mODERN dAY  ");

  assert.deepEqual(await tileNames(section), [OPEN_NAME]);
  assertNoPageErrors(jp, "odd case and spaces");
  await jp.context.close();
});

test("/play/cpu: punctuation is searched as text: a pattern like .* matches nothing, an apostrophe finds De'Aaron Fox", async () => {
  const jp = await visitorOn(browser(), "/play/cpu");

  const section = await searchCpu(jp, ".*");
  await section.getByText("No pools match “.*”").waitFor();
  assert.deepEqual(await tileNames(section), []);

  await section.getByRole("searchbox", { name: "Search pools or players" }).fill("de'aaron");
  assert.ok((await tileNames(section)).includes(OPEN_NAME), "Modern Day has De'Aaron Fox");
  assertNoPageErrors(jp, "punctuation");
  await jp.context.close();
});

test(
  "/play/cpu: a phone keyboard's curly apostrophe (De’Aaron) finds the same pools as a straight one",
  { todo: "violations.md: pool search doesn't match a curly apostrophe" },
  async () => {
    const jp = await visitorOn(browser(), "/play/cpu");
    try {
      const section = await searchCpu(jp, "De'Aaron");
      const straight = await tileNames(section);
      assert.ok(straight.length > 0, "starting state: the straight apostrophe finds pools");

      await section.getByRole("searchbox", { name: "Search pools or players" }).fill("De’Aaron");

      assert.deepEqual(await tileNames(section), straight);
    } finally {
      await jp.context.close();
    }
  },
);

// ── Custom Game's pool picker (/play/friends) ───────────────────────────────

/** A pool a new player can buy straight away (no wins needed). */
const BOUGHT = "fan-favorites";
const BOUGHT_NAME = poolDisplayInfo(BOUGHT).name;

/**
 * Starting state: a new player who has bought Fan Favorites, so the picker
 * offers two pools before any search.
 */
async function pickerPlayer() {
  const jp = await signedInPage(browser(), `${uniqueTag()} Picker GM`);
  await setProfile(playerId(jp), { purchased_pools: [BOUGHT] });
  return jp;
}

/**
 * Opens the picker on /play/friends (it starts on Random), waits until it
 * offers the bought pool (the player's pools have loaded), then searches it.
 * Returns the picker's panel.
 */
async function searchPicker(jp: JourneyPage, text: string) {
  await jp.page.goto(appUrl("/play/friends"));
  await jp.page.getByRole("heading", { level: 1, name: "Custom Game" }).waitFor();
  await jp.page.getByRole("button", { name: /Random Pool$/ }).click();
  const box = jp.page.getByRole("textbox", { name: "Search pools" });
  const panel = box.locator("xpath=..");
  await panel.getByRole("button", { name: new RegExp(`${BOUGHT_NAME}$`) }).waitFor();
  await box.fill(text);
  return panel;
}

test("Custom Game: searching the picker and picking the pool creates the game in that pool", async () => {
  const jp = await pickerPlayer();
  const panel = await searchPicker(jp, "modern");

  await panel.getByRole("button", { name: new RegExp(`${OPEN_NAME}$`) }).click();

  // The picker closes on the pick and the setup names the pool.
  await jp.page.getByRole("textbox", { name: "Search pools" }).waitFor({ state: "hidden" });
  await jp.page.getByRole("button", { name: new RegExp(`^See the \\d+ players in ${OPEN_NAME}$`) }).waitFor();
  await jp.page.getByRole("button", { name: "Create & get invite link" }).click();
  await jp.page.waitForURL(/\/match\/[0-9a-f-]{36}$/);
  const id = new URL(jp.page.url()).pathname.split("/").pop()!;
  const { data, error } = await useLocalStack().admin.from("matches").select("category, host_id").eq("id", id).single();
  assert.equal(error, null);
  assert.deepEqual(data, { category: OPEN, host_id: jp.player!.id });
  assertNoPageErrors(jp, "picker pick");
  await jp.context.close();
});

test("Custom Game: the picker offers nothing for a search with no match, or for a pool the player hasn't unlocked", async () => {
  const jp = await pickerPlayer();

  for (const text of ["zzqx", LOCKED_NAME]) {
    const panel = await searchPicker(jp, text);
    assert.equal(await panel.getByRole("button").count(), 0, `"${text}" offers a pool`);
  }
  assertNoPageErrors(jp, "picker no match");
  await jp.context.close();
});

test("Custom Game: the picker finds a pool searched in odd case with spaces around it", async () => {
  const jp = await pickerPlayer();

  const panel = await searchPicker(jp, "  MODERN day ");

  // A chip reads as the pool's name, sometimes after its badge.
  const offered = (await panel.getByRole("button").allInnerTexts()).map((t) => t.trim());
  assert.equal(offered.length, 1, `offered: ${offered.join(", ")}`);
  assert.ok(offered[0].endsWith(OPEN_NAME), offered[0]);
  assertNoPageErrors(jp, "picker odd case");
  await jp.context.close();
});
