/**
 * Journey: buying a pool with coins on /play/cpu (the pool tiles; "Unlock for
 * N" posts to /api/purchase). A player who can afford an open pool buys it: the
 * coins come off their balance, the tile turns into a link that starts a draft
 * of that pool. Too few coins, or a pool still locked behind wins, can't be
 * bought.
 *
 * Invalid input doesn't apply through the screen: the tiles only offer real
 * pools at the server's price (bad ids and prices: tests/api/purchase/buyPool).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { getPoolCondition, getPoolCost, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { setProfile, textOf } from "../../../helpers/journeyPages";
import { eventually, headerCoinsShow, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

/** Coins only (no wins needed): "Free to unlock" for its price. */
const POOL = "fan-favorites";
const PRICE = getPoolCost(POOL);
const NAME = poolDisplayInfo(POOL).name;
/** Open after 3 wins, then for sale. */
const LOCKED = "2020s-stars";

type Wallet = { coins: number; purchased_pools: string[] };

/** The pool's tile on /play/cpu, found by searching for it. */
async function tileOf(jp: Awaited<ReturnType<typeof playerWith>>["jp"], name: string) {
  await jp.page.getByRole("heading", { level: 1, name: "vs CPU" }).waitFor();
  await jp.page.getByRole("searchbox", { name: "Search pools" }).fill(name);
  return jp.page.locator("main").getByText(name, { exact: true }).first();
}

test("a player with enough coins buys a pool: the price comes off, the tile links to a draft of it, and the draft starts", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE + 150 }, path: "/play/cpu" });
  await tileOf(jp, NAME);
  const buy = jp.page.getByRole("button", { name: new RegExp(`${NAME}.*Unlock for ${PRICE}`) });
  await buy.click();

  const wallet = await eventually(
    () => profileRow<Wallet>(id, "coins, purchased_pools"),
    (w) => (w?.purchased_pools ?? []).includes(POOL),
    "the pool is bought",
  );
  assert.deepEqual(wallet, { coins: 150, purchased_pools: [POOL] });
  const play = jp.page.getByRole("link", { name: new RegExp(NAME) }).filter({ hasText: /players/ });
  await play.waitFor();
  assert.equal(await buy.count(), 0, "no buy button left");

  await play.click();
  await jp.page.waitForURL((u) => u.pathname === "/draft" && u.searchParams.get("category") === POOL);
  await jp.page.getByRole("heading", { name: "Your roster" }).waitFor();
  assert.match(await textOf(jp), new RegExp(`Player 1 of \\d+ ${NAME}`));
  await jp.page
    .getByRole("button", { name: /^Bid \$\d+$|^Pass/ })
    .first()
    .waitFor();
  assertNoPageErrors(jp, "buy a pool");
  await jp.context.close();
});

test(
  "after buying a pool, the header shows the balance less the price without a reload",
  { todo: "violations.md: the header coin balance doesn't update after a purchase" },
  async () => {
    const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE + 150 }, path: "/play/cpu" });
    await headerCoinsShow(jp, PRICE + 150);
    await tileOf(jp, NAME);
    await jp.page.getByRole("button", { name: new RegExp(`${NAME}.*Unlock for ${PRICE}`) }).click();
    await eventually(
      () => profileRow<Wallet>(id, "coins, purchased_pools"),
      (w) => w?.coins === 150,
      "the price is taken",
    );
    try {
      await headerCoinsShow(jp, 150);
    } finally {
      await jp.context.close();
    }
  },
);

test("a player short of the price can't buy the pool: the tile says what it costs, is disabled, and nothing is spent", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE - 1 }, path: "/play/cpu" });
  await tileOf(jp, NAME);
  const tile = jp.page.getByRole("button", { name: new RegExp(`${NAME}.*${PRICE} to unlock`) });
  await tile.waitFor();
  assert.equal(await tile.isDisabled(), true);
  await tile.click({ force: true });
  // Long enough for a purchase request to land if one were sent.
  await jp.page.waitForTimeout(1500);
  assert.deepEqual(await profileRow<Wallet>(id, "coins, purchased_pools"), { coins: PRICE - 1, purchased_pools: [] });
  assert.equal(await jp.page.getByRole("link", { name: new RegExp(NAME) }).count(), 0);
  assertNoPageErrors(jp, "short of coins");
  await jp.context.close();
});

test(
  "when the server refuses a purchase (the coins were spent elsewhere), the page says so and the pool stays unbought",
  { todo: "violations.md: a refused pool purchase on /play/cpu shows nothing" },
  async () => {
    const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE + 150 }, path: "/play/cpu" });
    await tileOf(jp, NAME);
    const buy = jp.page.getByRole("button", { name: new RegExp(`${NAME}.*Unlock for ${PRICE}`) });
    await buy.waitFor();
    // The page still thinks the player can afford it; the server knows better.
    await setProfile(id, { coins: PRICE - 1 });
    const refused = jp.page.waitForResponse((r) => r.url().endsWith("/api/purchase"));
    await buy.click();
    assert.equal((await refused).status(), 402);
    try {
      assert.deepEqual(await profileRow<Wallet>(id, "coins, purchased_pools"), {
        coins: PRICE - 1,
        purchased_pools: [],
      });
      await jp.page.getByText(/Not enough coins/i).waitFor({ timeout: 5_000 });
    } finally {
      await jp.context.close();
    }
  },
);

test("a pool still locked behind wins shows what unlocks it and offers no way to buy, even with coins to spare", async () => {
  const lockedName = poolDisplayInfo(LOCKED).name;
  const { jp, id } = await playerWith(browser(), { profile: { coins: 5000 }, path: "/play/cpu" });
  await tileOf(jp, lockedName);
  await jp.page.getByRole("button", { name: `See who unlocks ${lockedName}` }).waitFor();
  assert.match(
    await jp.page.getByRole("button", { name: `See who unlocks ${lockedName}` }).innerText(),
    new RegExp(getPoolCondition(LOCKED)!.description),
  );
  assert.equal(await jp.page.getByRole("button", { name: new RegExp(`${lockedName}.*Unlock for`) }).count(), 0);
  assert.equal(await jp.page.getByRole("link", { name: new RegExp(lockedName) }).count(), 0);
  assert.deepEqual(await profileRow<Wallet>(id, "coins, purchased_pools"), { coins: 5000, purchased_pools: [] });
  assertNoPageErrors(jp, "locked pool");
  await jp.context.close();
});
