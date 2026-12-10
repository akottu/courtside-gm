/**
 * Journey: wearing and upgrading a cosmetic's tier in the locker's "What
 * you're wearing" panel (LockerSlots, on the profile's Customize tab; buying
 * posts to /api/purchase, then wears it). A player wearing a ring they own
 * buys its tier II from the panel: the price comes off and they wear II. A
 * player who owns II can go back to wearing I. Too few coins for the next
 * tier, or a tier two steps up, can't be bought.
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

const RING = "bronze";
const LABEL = RINGS[RING].label;
const II = cosmeticPrice(`ring:${RING}@2`)!;
const III = cosmeticPrice(`ring:${RING}@3`)!;

type Look = { coins: number; purchased_cosmetics: string[]; avatar_url: string | null };

/** The ring's tier buttons in the panel at the top of the Customize tab. */
async function ringTiers(jp: JourneyPage) {
  await jp.page.getByRole("tab", { name: "Customize" }).click();
  const tiers = jp.page.getByRole("group", { name: `${LABEL} tiers` });
  await tiers.waitFor();
  return tiers;
}

test("a player wearing a ring buys its tier II from the panel: the price comes off and they wear II", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: {
      coins: II + 30,
      purchased_cosmetics: [`ring:${RING}`],
      avatar_url: buildStyle({ avatar: null, ring: RING }),
    },
    path: "/profile",
  });
  const tiers = await ringTiers(jp);
  assert.equal(await tiers.getByRole("button", { name: "I", exact: true }).getAttribute("aria-pressed"), "true");
  await tiers.getByRole("button", { name: /^II\b/ }).click();

  const look = await eventually(
    () => profileRow<Look>(id, "coins, purchased_cosmetics, avatar_url"),
    (l) => parseStyle(l?.avatar_url).ringTier === 2,
    "tier II is worn",
  );
  assert.deepEqual(
    { coins: look!.coins, owned: look!.purchased_cosmetics, ring: parseStyle(look!.avatar_url).ring },
    { coins: 30, owned: [`ring:${RING}`, `ring:${RING}@2`], ring: RING },
  );
  // II is now a tier they own and wear.
  await tiers.getByRole("button", { name: "II", exact: true, pressed: true }).waitFor();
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
    path: "/profile",
  });
  const tiers = await ringTiers(jp);
  await tiers.getByRole("button", { name: "I", exact: true }).click();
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
    path: "/profile",
  });
  const tiers = await ringTiers(jp);
  const buyII = tiers.getByRole("button", { name: /^II\b/ });
  assert.equal(await buyII.isDisabled(), true);
  await buyII.click({ force: true });
  // III is shown, but as a locked label rather than something to press.
  assert.equal(await tiers.getByRole("button", { name: /^III\b/ }).count(), 0);
  assert.ok(III > II);
  await jp.page.waitForTimeout(1500);
  assert.deepEqual(await profileRow<Look>(id, "coins, purchased_cosmetics"), {
    coins: II - 1,
    purchased_cosmetics: [`ring:${RING}`],
  });
  assertNoPageErrors(jp, "short of tier II");
  await jp.context.close();
});
