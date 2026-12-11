/**
 * Journey: the Shop (/shop), and buying a pool where you hit it. The header's
 * coin balance opens the Shop, as does the profile's Shop tab (on Style; the Shop
 * links back to the profile). Its Pools tab lists the pools for sale, and
 * buying one takes the price off and makes it the player's. New game's pool
 * picker offers the same pools for sale: buying one there picks it. Too few
 * coins can't buy; a visitor is asked to sign in.
 *
 * Invalid input doesn't apply through the screen: the Shop only offers real
 * pools at the server's price (bad ids and prices: tests/api/purchase/buyPool).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { getPoolCost, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { visitorOn } from "../../../helpers/journeyPages";
import { eventually, headerCoinsShow, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

/** Coins only (no wins needed): for sale to a new player. */
const POOL = "fan-favorites";
const PRICE = getPoolCost(POOL);
const NAME = poolDisplayInfo(POOL).name;

type Wallet = { coins: number; purchased_pools: string[] };

test("the header's coins open the Shop; a pool bought in its Pools tab costs its price and leaves For sale", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE + 60 }, path: "/" });
  try {
    await headerCoinsShow(jp, PRICE + 60);
    await jp.page.locator('header a[title="Coins"]').click();
    await jp.page.waitForURL((u) => u.pathname === "/shop");
    await jp.page.getByRole("heading", { level: 1, name: "Shop" }).waitFor();
    await jp.page.getByRole("tab", { name: "Pools" }).click();
    await jp.page.waitForURL((u) => u.searchParams.get("tab") === "pools");
    const row = jp.page.getByRole("listitem").filter({ hasText: NAME });
    await row.getByRole("button", { name: /^Unlock for/ }).click();

    const wallet = await eventually(
      () => profileRow<Wallet>(id, "coins, purchased_pools"),
      (w) => (w?.purchased_pools ?? []).includes(POOL),
      "the pool is bought",
    );
    assert.deepEqual(wallet, { coins: 60, purchased_pools: [POOL] });
    await headerCoinsShow(jp, 60);
    await row.waitFor({ state: "detached" });
    assertNoPageErrors(jp, "/shop buy a pool");
  } finally {
    await jp.context.close();
  }
});

test("New game's pool picker offers a pool for sale: buying it there takes the coins and picks it", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: { coins: PRICE + 10 },
    path: "/play/new?vs=cpu&mode=standard",
  });
  try {
    await jp.page.getByRole("button", { name: "Random Pool" }).click();
    await jp.page.getByRole("button", { name: `${NAME}: unlock for ${PRICE} coins` }).click();
    const sheet = jp.page.getByRole("dialog", { name: new RegExp(`Unlock ${NAME}`) });
    await sheet.getByRole("button", { name: "Unlock", exact: true }).click();

    await eventually(
      () => profileRow<Wallet>(id, "coins, purchased_pools"),
      (w) => (w?.purchased_pools ?? []).includes(POOL) && w?.coins === 10,
      "the pool is bought",
    );
    await sheet.waitFor({ state: "detached" });
    // Picked: the picker offers its player list.
    await jp.page.getByRole("button", { name: new RegExp(`players in ${NAME}$`) }).waitFor();
    assertNoPageErrors(jp, "/play/new buy a pool");
  } finally {
    await jp.context.close();
  }
});

test("too few coins: the pool's Unlock is off and nothing is spent", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE - 1 }, path: "/shop?tab=pools" });
  try {
    const row = jp.page.getByRole("listitem").filter({ hasText: NAME });
    const unlock = row.getByRole("button", { name: /^Unlock for/ });
    await unlock.waitFor();
    assert.equal(await unlock.isDisabled(), true);
    await row.getByText("1 coin to go").waitFor();
    assert.deepEqual(await profileRow<Wallet>(id, "coins, purchased_pools"), {
      coins: PRICE - 1,
      purchased_pools: [],
    });
  } finally {
    await jp.context.close();
  }
});

test("a visitor opening the Shop is asked to sign in, and no tabs show", async () => {
  const jp = await visitorOn(browser(), "/shop");
  try {
    await jp.page.getByRole("heading", { level: 1, name: "Shop" }).waitFor();
    await jp.page.locator("main").getByRole("button", { name: "Sign in with Google" }).waitFor();
    assert.equal(await jp.page.getByRole("tablist", { name: "Shop" }).count(), 0);
    assertNoPageErrors(jp, "/shop visitor");
  } finally {
    await jp.context.close();
  }
});

test("the profile's Shop tab opens the Shop on Style (tabs Style, Pools, Modes), and the Shop's back link returns to the profile", async () => {
  const { jp } = await playerWith(browser(), { path: "/profile" });
  try {
    await jp.page.locator("main").getByRole("link", { name: "Shop", exact: true }).click();
    await jp.page.waitForURL((u) => u.pathname === "/shop" && u.searchParams.get("tab") === "style");
    const tabs = jp.page.getByRole("tablist", { name: "Shop" }).getByRole("tab");
    // The tabs show once the player's shop has loaded: wait for them before reading.
    await tabs.first().waitFor();
    assert.deepEqual(await tabs.allInnerTexts(), ["Style", "Pools", "Modes"]);
    assert.equal(await jp.page.getByRole("tab", { name: "Style" }).getAttribute("aria-selected"), "true");
    await jp.page.locator("main").getByRole("link", { name: "Profile", exact: true }).click();
    await jp.page.waitForURL((u) => u.pathname === "/profile");
    assertNoPageErrors(jp, "profile ↔ shop");
  } finally {
    await jp.context.close();
  }
});
