/**
 * Journey: a shared pool link (/draft?category=<pool>&try=1, a creator's list
 * shared with their audience: 7688437). It lets a signed-in player play a
 * pool they haven't unlocked, and that must never unlock it for them
 * (violations.md, "Shared pool links open locked pools"): afterwards the pool
 * is still for sale on /play/cpu, a plain link to it still goes to the pool
 * picker, and the server still refuses a match in it.
 *
 * Paths: the link plays the locked pool to a saved result and leaves it locked
 * (happy, with the sad "still locked" ending state); a try flag that isn't "1"
 * doesn't open the pool, and an unknown pool on a shared link goes home
 * (invalid). A locked pool without the flag going to the picker:
 * tests/e2e/journeys/play/draft.test.ts. The server refusals with games
 * already played in the pool: tests/api/match/create, tests/api/group/create,
 * tests/api/purchase/buyPool.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { getPoolCost, isPoolUnlocked, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser } from "../../../helpers/journey";
import { assertSavedAsShown, playSignedIn } from "../../../helpers/playDraft";
import { postFromPage } from "../../../helpers/playMatch";
import { profileRow } from "../../../helpers/journeyFlows";
import { useLocalStack } from "../../../helpers/localSupabase";

const browser = useBrowser();

/** Sold for coins, no wins needed: locked for a new player until bought. */
const POOL = "fan-favorites";
const NAME = poolDisplayInfo(POOL).name;
const PRICE = getPoolCost(POOL);

/** The bid pad: a draft has started. */
const bidPad = (page: import("playwright").Page) => page.getByRole("button", { name: /^Bid \$\d+$/ });

test("a player who plays a locked pool from a shared link gets the game saved, and the pool stays locked for them", async () => {
  assert.equal(isPoolUnlocked(POOL, 0, [], []), false, `${POOL} is open to a new player: pick a locked pool`);

  // Action: the player opens the shared link and plays it to the result.
  const g = await playSignedIn(
    browser(),
    appUrl(`/draft?category=${POOL}&try=1`),
    "Shared link",
    /^✓ Game saved to your profile$/,
  );
  const { jp, player } = g;
  await assertSavedAsShown(g, { mode: "cpu", category: POOL });

  // Ending state, stored: nothing bought or unlocked.
  const profile = await profileRow<{ purchased_pools: string[]; unlocked_pools: string[] }>(
    player.id,
    "purchased_pools, unlocked_pools",
  );
  assert.deepEqual(profile?.purchased_pools ?? [], [], "the pool was given to the player");
  assert.ok(!(profile?.unlocked_pools ?? []).includes(POOL), "the pool was marked unlocked");

  // Any achievement the game earned counts as already shown, so no toast covers the pages below.
  await jp.context.addInitScript(([key, ids]) => localStorage.setItem(key, JSON.stringify(ids)), [
    `cgm-achievements-seen:${player.id}`,
    ACHIEVEMENTS.map((a) => a.id),
  ] as const);

  // Ending state, seen: /play/cpu still sells the pool and doesn't link to a draft of it.
  await jp.page.goto(appUrl("/play/cpu"));
  await jp.page.getByRole("heading", { level: 1, name: "vs CPU" }).waitFor();
  await jp.page.getByRole("searchbox", { name: "Search pools" }).fill(NAME);
  await jp.page
    .getByRole("button", { name: new RegExp(`${NAME}.*(Unlock for ${PRICE}|${PRICE} to unlock)`) })
    .waitFor();
  assert.equal(await jp.page.getByRole("link", { name: new RegExp(NAME) }).count(), 0, "the tile links to a draft");

  // A plain link to the pool (no try flag) still goes to the pool picker without starting a draft.
  await jp.page.goto(appUrl(`/draft?category=${POOL}`));
  await jp.page.waitForURL(appUrl("/play/cpu"));
  assert.equal(await bidPad(jp.page).count(), 0);

  // The server still refuses a match in it.
  const res = await postFromPage(jp, "/api/match", { op: "create", category: POOL, format: "rounds" });
  assert.deepEqual(res, { status: 403, json: { error: "You haven't unlocked that pool yet." } });
  const { data: matches, error } = await useLocalStack().admin.from("matches").select("id").eq("host_id", player.id);
  if (error) throw new Error(`matches: ${error.message}`);
  assert.deepEqual(matches, []);

  assertNoPageErrors(jp, "after the shared link");
  await jp.context.close();
});

test("a try flag that isn't 1 doesn't open a locked pool: the player goes to the pool picker", async () => {
  const jp = await signedInPage(browser());
  await jp.page.goto(appUrl(`/draft?category=${POOL}&try=yes`));
  await jp.page.waitForURL(appUrl("/play/cpu"));
  assert.equal(await bidPad(jp.page).count(), 0);
  assertNoPageErrors(jp, "try=yes");
  await jp.context.close();
});

test("a shared link to a pool that doesn't exist sends the player home without starting a draft", async () => {
  const jp = await signedInPage(browser());
  await jp.page.goto(appUrl("/draft?category=no-such-pool&try=1"));
  await jp.page.waitForURL(appUrl("/"));
  assert.equal(await bidPad(jp.page).count(), 0);
  assertNoPageErrors(jp, "unknown pool on a shared link");
  await jp.context.close();
});
