/**
 * Journey: a mode's page opened in a pool the player doesn't own
 * (src/components/modes/ModeGate.tsx, LockedPool.tsx). Games are started only
 * in pools you've unlocked and bought; a link to a mode in another pool (?category=)
 * shows how to get it instead of the game.
 *
 * Paths: the locked-pool screen shows, with the way back to New game, and no
 * game starts (sad); buying the pool there starts the game in it (happy); a
 * pool the player owns starts the game (happy); a visitor can still try any
 * pool (happy). An unknown pool stays behind the gate: modeGate.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { modeItem } from "@/domain/progression/modeUnlocks";
import { getPoolCost, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { appUrl, assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { textOf, visitorOn } from "../../../helpers/journeyPages";
import { playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();
/** A pool a new account can buy (no wins needed) but doesn't own. */
const POOL = "clutch";
const NAME = poolDisplayInfo(POOL).name;
const PRICE = getPoolCost(POOL);
/** Blacktop, opened as if bought. */
const OPENED = { purchased_cosmetics: [modeItem("blacktop")] };

/** The draft board has started: its roster heading shows. */
const board = (jp: JourneyPage) => jp.page.getByRole("heading", { name: "Your roster" });
const lockedHeading = (jp: JourneyPage) => jp.page.getByRole("heading", { level: 1, name: `${NAME} is locked` });

async function poolsOf(id: string): Promise<{ coins: number; purchased_pools: string[] }> {
  const row = await profileRow<{ coins: number; purchased_pools: string[] | null }>(id, "coins, purchased_pools");
  return { coins: row!.coins, purchased_pools: row!.purchased_pools ?? [] };
}

test("a player who opened Blacktop but doesn't own the pool in the link sees it locked, with the way back, and no game", async () => {
  const { jp } = await playerWith(browser(), { profile: { ...OPENED, coins: 0 } });
  await jp.page.goto(appUrl(`/blacktop?category=${POOL}`));
  await lockedHeading(jp).waitFor();
  const text = await textOf(jp, "main");
  assert.match(text, new RegExp(`You haven't unlocked ${NAME}, so you can't start a game in it`));
  assert.ok(await jp.page.getByRole("button", { name: "Unlock" }).isDisabled(), "Unlock works with 0 coins");
  assert.equal(
    await jp.page.getByRole("link", { name: "Pick another pool" }).getAttribute("href"),
    "/play/new?vs=cpu&mode=blacktop",
  );
  assert.equal(await board(jp).count(), 0, "the draft board shows behind the locked pool");
  assertNoPageErrors(jp, "locked pool");
  await jp.context.close();
});

test("buying the pool on the locked screen takes the price once and starts Blacktop in it", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { ...OPENED, coins: PRICE + 50 } });
  await jp.page.goto(appUrl(`/blacktop?category=${POOL}`));
  await lockedHeading(jp).waitFor();
  const before = await poolsOf(id);
  assert.ok(before.coins >= PRICE, `${before.coins} coins, short of ${NAME}`);

  await jp.page.getByRole("button", { name: "Unlock" }).click();
  await board(jp).waitFor();
  assert.match(await textOf(jp), new RegExp(NAME));
  const after = await poolsOf(id);
  assert.equal(after.coins, before.coins - PRICE);
  assert.ok(after.purchased_pools.includes(POOL), "the pool isn't stored as bought");
  assertNoPageErrors(jp, "pool bought");
  await jp.context.close();
});

test("a pool the player owns starts Blacktop in it, no locked screen", async () => {
  const { jp } = await playerWith(browser(), { profile: { ...OPENED, purchased_pools: [POOL] } });
  await jp.page.goto(appUrl(`/blacktop?category=${POOL}`));
  await board(jp).waitFor();
  assert.equal(await lockedHeading(jp).count(), 0);
  assertNoPageErrors(jp, "owned pool");
  await jp.context.close();
});

test("a visitor can still try Blacktop in a pool new accounts don't own", async () => {
  const jp = await visitorOn(browser(), `/blacktop?category=${POOL}`);
  await board(jp).waitFor();
  assert.equal(await lockedHeading(jp).count(), 0);
  assertNoPageErrors(jp, "visitor locked pool");
  await jp.context.close();
});
