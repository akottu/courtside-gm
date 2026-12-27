/**
 * Journey: wearing, trying on and upgrading a cosmetic's tier in the locker's
 * Upgrades panel (LockerUpgrades, under the showcase in the Shop's Style tab;
 * buying posts to /api/purchase, then wears it). A player wearing a ring they
 * own buys its tier II from the panel: the price comes off and they wear II. A
 * player who owns II can go back to wearing I. Trying on a tier they don't own
 * shows it in the showcase and saves nothing. Too few coins for the next tier,
 * or a tier two steps up, can't be bought.
 *
 * Invalid input doesn't apply through the screen: the panel only offers the
 * next tier at the server's price (unknown or out-of-order ids:
 * tests/api/purchase/buyCosmetic).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStyle, parseStyle, RINGS } from "@/domain/progression/cosmetics";
import { cosmeticPrice } from "@/domain/progression/lockerSlots";
import { assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { eventually, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

const RING = "TANGERINE";
const LABEL = RINGS[RING].label;
const II = cosmeticPrice(`ring:${RING}@2`)!;
const III = cosmeticPrice(`ring:${RING}@3`)!;

type Look = { coins: number; purchased_cosmetics: string[]; avatar_url: string | null };

/** The ring's tiers in the Upgrades panel of the Shop's Style tab (where the player starts): opened, on Ring. */
async function ringTiers(jp: JourneyPage) {
  await jp.page.getByRole("button", { name: "Upgrades" }).click();
  await jp.page.getByRole("tab", { name: "Ring" }).click();
  const tiers = jp.page.getByRole("list", { name: `${LABEL} tiers` });
  await tiers.waitFor();
  return tiers;
}
/** A tier's row in the list (I is the first). */
const row = (tiers: Awaited<ReturnType<typeof ringTiers>>, tier: number) => tiers.getByRole("listitem").nth(tier - 1);

test("a player wearing a ring buys its tier II from the panel: the price comes off and they wear II", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: {
      coins: II + 30,
      purchased_cosmetics: [`ring:${RING}`],
      avatar_url: buildStyle({ avatar: null, ring: RING }),
    },
    path: "/shop?tab=style",
  });
  const tiers = await ringTiers(jp);
  await row(tiers, 1).getByText("Wearing").waitFor();
  await tiers.getByRole("button", { name: /^Buy tier II for/ }).click();

  const look = await eventually(
    () => profileRow<Look>(id, "coins, purchased_cosmetics, avatar_url"),
    (l) => parseStyle(l?.avatar_url).ringTier === 2,
    "tier II is worn",
  );
  assert.deepEqual(
    { coins: look!.coins, owned: look!.purchased_cosmetics, ring: parseStyle(look!.avatar_url).ring },
    { coins: 30, owned: [`ring:${RING}`, `ring:${RING}@2`], ring: RING },
  );
  // II is now a tier they own and wear, and I one they can go back to.
  await row(tiers, 2).getByText("Wearing").waitFor();
  await tiers.getByRole("button", { name: "Wear tier I" }).waitFor();
  assertNoPageErrors(jp, "buy tier II");
  await jp.context.close();
});

test("a player who owns II and wears it goes back to wearing I, and nothing is charged", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: {
      coins: 0,
      purchased_cosmetics: [`ring:${RING}`, `ring:${RING}@2`],
      avatar_url: buildStyle({ avatar: null, ring: RING, ringTier: 2 }),
    },
    path: "/shop?tab=style",
  });
  const tiers = await ringTiers(jp);
  await tiers.getByRole("button", { name: "Wear tier I" }).click();
  const look = await eventually(
    () => profileRow<Look>(id, "coins, purchased_cosmetics, avatar_url"),
    (l) => parseStyle(l?.avatar_url).ring === RING && parseStyle(l?.avatar_url).ringTier === undefined,
    "tier I is worn",
  );
  assert.equal(look!.coins, 0);
  assertNoPageErrors(jp, "wear tier I");
  await jp.context.close();
});

test("a player short of tier II's price can't buy it, and tier III isn't offered yet: nothing is spent", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: {
      coins: II - 1,
      purchased_cosmetics: [`ring:${RING}`],
      avatar_url: buildStyle({ avatar: null, ring: RING }),
    },
    path: "/shop?tab=style",
  });
  const tiers = await ringTiers(jp);
  const buyII = tiers.getByRole("button", { name: /^Buy tier II for/ });
  assert.equal(await buyII.isDisabled(), true);
  await buyII.click({ force: true });
  // III is shown, but locked rather than something to buy.
  assert.equal(await tiers.getByRole("button", { name: /^Buy tier III/ }).count(), 0);
  assert.ok(III > II);
  await jp.page.waitForTimeout(1500);
  assert.deepEqual(await profileRow<Look>(id, "coins, purchased_cosmetics"), {
    coins: II - 1,
    purchased_cosmetics: [`ring:${RING}`],
  });
  assertNoPageErrors(jp, "short of tier II");
  await jp.context.close();
});

test("a player tries on a ring tier they don't own: the showcase wears it, nothing is saved, and it comes off again", async () => {
  const start = buildStyle({ avatar: null, ring: RING });
  const { jp, id } = await playerWith(browser(), {
    profile: { coins: 0, purchased_cosmetics: [`ring:${RING}`], avatar_url: start },
    path: "/shop?tab=style",
  });
  const tiers = await ringTiers(jp);
  await tiers.getByRole("button", { name: "Try on tier V" }).click();
  const badge = jp.page.getByRole("button", { name: /^Trying on Ring V/ });
  await badge.waitFor();
  // The showcase's ring is tier V (its title says so); the stored look hasn't changed.
  await jp.page.locator(`[title="${LABEL} ring V"]`).first().waitFor();
  await jp.page.waitForTimeout(1000);
  assert.deepEqual(await profileRow<Look>(id, "coins, purchased_cosmetics, avatar_url"), {
    coins: 0,
    purchased_cosmetics: [`ring:${RING}`],
    avatar_url: start,
  });
  await badge.click();
  await badge.waitFor({ state: "hidden" });
  assertNoPageErrors(jp, "try on tier V");
  await jp.context.close();
});
