/**
 * Journey: buying a cosmetic with coins in the Shop's Style tab
 * (AvatarPicker; buying posts to /api/purchase, then wears it). A legend's
 * jersey is earned by winning a series with him, then bought: a player who
 * won with Michael Jordan (one saved win) and has the coins buys his jersey,
 * pays for it, and their profile picture becomes it. Too few coins, or a
 * jersey not earned yet, can't be bought.
 *
 * Invalid input doesn't apply through the screen: the picker only offers real
 * items at the server's price (unknown ids: tests/api/purchase/buyCosmetic).
 */
import { test } from "node:test";
import { parseStyle } from "@/domain/progression/cosmetics";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { COINS } from "@/domain/progression/coins";
import { CATEGORY_LABELS, jerseyGroup, unlockHint } from "@/domain/progression/lockerSlots";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { jerseyAvatarValue } from "@/domain/players/jerseyAvatar";
import type { Player } from "@/domain/types";
import { assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { savedRosterNames } from "../../../helpers/journeyPages";
import { eventually, playerWith, profileRow } from "../../../helpers/journeyFlows";

const browser = useBrowser();

/** On the roster of the saved win (savedGameOf), so his jersey is earned by it. */
const LEGEND = (playersData as Player[]).find((p) => p.id === 1)!;
const ITEM = `jersey:${LEGEND.id}`;
/** Jordan's Bulls #23: a Galaxy jersey (his best season in it is a 99), at the Galaxy price. */
const GROUP = jerseyGroup(String(LEGEND.id))!;
const PRICE = COINS.JERSEY_COSTS[GROUP];
/** The achievement whose reward is the jersey. */
const EARNED_BY = ACHIEVEMENTS.find((a) => a.reward?.kind === "jersey" && a.reward.playerId === LEGEND.id)!;

type Look = { coins: number; purchased_cosmetics: string[]; avatar_url: string | null };

/** The jersey's tile in the Shop's Style tab (where the player starts), under the Legends chip. */
async function jerseyTile(jp: JourneyPage) {
  await jp.page
    .getByRole("group", { name: "Categories" })
    .getByRole("button", { name: CATEGORY_LABELS.legends })
    .click();
  return jp.page.getByRole("button", { name: new RegExp(`^${LEGEND.name}, number ${LEGEND.number}`) });
}

/** A new account's look: its practice kit and nothing chosen (src/domain/progression/practiceKits). */
const KIT_LOOK = /^style:\{"d" ?: ?"[a-z]+"\}$/;

/** Their picture as the Style tab shows it (the preview at the top, and the jersey slot of "What you're wearing"). */
const profilePicture = (jp: JourneyPage) =>
  jp.page.locator("main").locator(`[title*="${LEGEND.name} #${LEGEND.number}"]`);

test("a player who earned a legend's jersey and has the coins buys it: the price comes off and their profile picture becomes it", async () => {
  assert.ok(savedRosterNames().includes(LEGEND.name), "the saved win has the legend on it");
  const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE + 40 }, wins: 1, path: "/shop?tab=style" });
  const tile = await jerseyTile(jp);
  await tile.waitFor();
  assert.equal(await profilePicture(jp).count(), 0, "not wearing it yet");
  // Enabled once the achievements have loaded and found the win with him.
  await tile.click();

  const look = await eventually(
    () => profileRow<Look>(id, "coins, purchased_cosmetics, avatar_url"),
    (l) => parseStyle(l?.avatar_url).avatar === jerseyAvatarValue(LEGEND),
    "the jersey is worn",
  );
  assert.deepEqual(
    { coins: look!.coins, purchased_cosmetics: look!.purchased_cosmetics, avatar: parseStyle(look!.avatar_url).avatar },
    { coins: 40, purchased_cosmetics: [ITEM], avatar: jerseyAvatarValue(LEGEND) },
  );
  await profilePicture(jp).first().waitFor();
  // And it stays after a reload: it's the stored picture, not just the page's state.
  await jp.page.reload();
  await profilePicture(jp).first().waitFor();
  assertNoPageErrors(jp, "buy a jersey");
  await jp.context.close();
});

test("a player short of the jersey's price can't buy it: the tile is disabled and nothing is spent or worn", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { coins: PRICE - 1 }, wins: 1, path: "/shop?tab=style" });
  const tile = await jerseyTile(jp);
  await tile.waitFor();
  // Wait until the achievements have loaded (the tile shows the coin mark, not the lock), then check it's disabled.
  await jp.page.getByText("Checking your games…").waitFor({ state: "hidden" });
  assert.equal(await tile.isDisabled(), true);
  await tile.click({ force: true });
  await jp.page.waitForTimeout(1500);
  const after = await profileRow<Look>(id, "coins, purchased_cosmetics, avatar_url");
  assert.deepEqual(
    { coins: after!.coins, purchased_cosmetics: after!.purchased_cosmetics },
    {
      coins: PRICE - 1,
      purchased_cosmetics: [],
    },
  );
  assert.match(after!.avatar_url ?? "", KIT_LOOK, "still the practice kit");
  assertNoPageErrors(jp, "short of coins");
  await jp.context.close();
});

test("a jersey not earned yet (never won with him) can't be bought, even with coins to spare: tapping it says how to earn it", async () => {
  const { jp, id } = await playerWith(browser(), { profile: { coins: 5000 }, path: "/shop?tab=style" });
  const tile = await jerseyTile(jp);
  await tile.waitFor();
  await jp.page.getByText("Checking your games…").waitFor({ state: "hidden" });
  // Its tip says how to earn it, and so does the tile once tapped.
  assert.equal(await tile.getAttribute("title"), EARNED_BY.description);
  await tile.click();
  await tile.getByText(unlockHint(EARNED_BY.description)).waitFor();
  await jp.page.waitForTimeout(1500);
  const after = await profileRow<Look>(id, "coins, purchased_cosmetics, avatar_url");
  assert.deepEqual(
    { coins: after!.coins, purchased_cosmetics: after!.purchased_cosmetics },
    {
      coins: 5000,
      purchased_cosmetics: [],
    },
  );
  assert.match(after!.avatar_url ?? "", KIT_LOOK, "still the practice kit");
  assertNoPageErrors(jp, "not earned");
  await jp.context.close();
});
