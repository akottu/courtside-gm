/**
 * Journey: the gate on a mode's page (src/components/modes/ModeGate.tsx). Every
 * mode but Standard goes on sale after MODE_UNLOCK_GAMES games in the mode
 * before it, then is bought with coins (src/domain/progression/modeUnlocks.ts).
 * A signed-in player who hasn't opened a mode sees how to open it instead of
 * the game; signed-out visitors can try any mode.
 *
 * Paths: the gate shows on every mode page, with the progress and the way to
 * open it, and no game starts, on sale or not (sad); buying it on the gate once
 * it's on sale starts the game (happy); the server refuses a purchase whose
 * coins were spent elsewhere (sad); an unknown pool in the URL doesn't get
 * past the gate, and only the pools a mode is always played in do (invalid).
 * Playing an opened mode to its saved result: the other files in this folder.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { FAMILY_POOLS } from "@/domain/players/families";
import { MODE_UNLOCK_GAMES, modeItem, modeUnlock, playsWord } from "@/domain/progression/modeUnlocks";
import { appUrl, assertNoPageErrors, signedInPage, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { playerId, savedGameOf, setProfile, textOf, visitorOn } from "../../../helpers/journeyPages";
import { useLocalStack, uniqueTag } from "../../../helpers/localSupabase";
import { playerWith } from "../../../helpers/journeyFlows";

const browser = useBrowser();
const BLACKTOP = modeUnlock("blacktop")!;

/** Every gated mode page and its id on the unlock ladder. */
const GATED: { path: string; id: string }[] = [
  { path: "/blacktop", id: "blacktop" },
  { path: "/mystery", id: "mystery" },
  { path: "/deficit", id: "deficit" },
  { path: "/full-gm", id: "full-gm" },
  { path: "/gauntlet", id: "gauntlet" },
  { path: "/nomination", id: "nomination" },
  { path: "/sunk-cost", id: "sunk-cost" },
  { path: "/x-factor", id: "xfactor" },
  { path: "/playoff-run", id: "playoff-run" },
  { path: "/second-price", id: "second-price" },
  { path: "/give-and-take", id: "give-and-take" },
  { path: "/luxury-tax", id: "luxury-tax" },
  { path: "/steal", id: "steal" },
  { path: "/bidding-war", id: "bidding-war" },
  { path: "/sealed-list", id: "sealed-list" },
  { path: "/read-the-room", id: "read-the-room" },
  { path: "/tag-team", id: "tag-team" },
  { path: "/falling-price", id: "falling-price" },
  { path: "/the-cut", id: "group-gauntlet" },
  { path: "/package-deal", id: "package-deal" },
  { path: "/downhill", id: "downhill" },
  { path: "/one-man-show", id: "one-man-show" },
  { path: "/snake-draft", id: "snake-draft" },
  { path: "/locker-room", id: "locker-room" },
  { path: "/pick-auction", id: "pick-auction" },
  { path: "/stock-market", id: "stock-market" },
];

async function profileOf(id: string): Promise<{ coins: number; purchased_cosmetics: string[] }> {
  const { data, error } = await useLocalStack()
    .admin.from("profiles")
    .select("coins, purchased_cosmetics")
    .eq("id", id)
    .single();
  if (error || !data) throw new Error(`profile ${id}: ${error?.message}`);
  return { coins: data.coins as number, purchased_cosmetics: (data.purchased_cosmetics as string[] | null) ?? [] };
}

/** Waits for the gate (its "Locked mode" line) and returns the main content's text. */
async function gateText(jp: JourneyPage): Promise<string> {
  await jp.page.getByText("Locked mode", { exact: true }).waitFor();
  return textOf(jp, "main");
}

/** The draft board has started: its roster heading shows. */
const board = (jp: JourneyPage) => jp.page.getByRole("heading", { name: "Your roster" });

test("a signed-in player one Standard game short sees Blacktop's gate: their progress, the way to open it, and no game", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Gated GM`);
  const id = playerId(jp);
  for (let i = 0; i < MODE_UNLOCK_GAMES - 1; i++) await savedGameOf(id);
  const { coins } = await profileOf(id);
  assert.ok(coins < BLACKTOP.cost, `a new player has ${coins} coins, enough to buy Blacktop`);

  await jp.page.goto(appUrl("/blacktop?category=modern-day"));
  const text = await gateText(jp);
  await jp.page.getByRole("heading", { level: 1, name: "Blacktop" }).waitFor();
  assert.match(
    text,
    new RegExp(`play ${MODE_UNLOCK_GAMES} Standard games to put Blacktop on sale, then unlock it with coins`),
  );
  assert.match(
    text,
    new RegExp(
      `Play ${MODE_UNLOCK_GAMES} Standard games to put it on sale: ${MODE_UNLOCK_GAMES - 1} of ${MODE_UNLOCK_GAMES}`,
    ),
  );
  assert.equal(await jp.page.getByRole("link", { name: "Play Standard" }).getAttribute("href"), "/play/cpu");
  const unlock = jp.page.getByRole("button", { name: /^Unlock for/ });
  assert.match(await unlock.innerText(), new RegExp(String(BLACKTOP.cost)));
  assert.ok(await unlock.isDisabled(), "the unlock button works before Blacktop is on sale");
  assert.match(text, new RegExp(`1 more Standard game, then it.s yours for ${BLACKTOP.cost} coins`));
  assert.equal(await board(jp).count(), 0, "the draft board shows behind the gate");
  assert.equal(await jp.page.getByRole("button", { name: /^Bid \$\d+$/ }).count(), 0);
  assertNoPageErrors(jp, "Blacktop gate");
  await jp.context.close();
});

test(`a signed-in player with ${MODE_UNLOCK_GAMES} Standard games saved finds Blacktop on sale, not open: the gate offers it`, async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Played GM`);
  const id = playerId(jp);
  for (let i = 0; i < MODE_UNLOCK_GAMES; i++) await savedGameOf(id);
  await jp.page.goto(appUrl("/blacktop?category=modern-day"));
  const text = await gateText(jp);
  assert.match(text, /Blacktop is on sale to you: unlock it with coins/);
  assert.match(text, new RegExp(`On sale: you've played ${MODE_UNLOCK_GAMES} Standard games`));
  assert.equal(await board(jp).count(), 0, "the draft board shows behind the gate");
  assertNoPageErrors(jp, "Blacktop on sale");
  await jp.context.close();
});

test("a signed-in player who put Blacktop on sale and has the coins unlocks it on its gate: the price comes off and the draft starts", async () => {
  // Five saved games put Blacktop on sale; their achievements count as already shown.
  const { jp, id } = await playerWith(browser(), {
    profile: { coins: BLACKTOP.cost + 50 },
    wins: MODE_UNLOCK_GAMES,
  });
  // The gate is a full-screen page with no header (playerWith waits for one): go there after.
  await jp.page.goto(appUrl("/blacktop?category=modern-day"));
  await gateText(jp);
  // The wins' missions paid out on the home page: the balance at the gate is what's spent from.
  const before = await profileOf(id);
  assert.ok(before.coins >= BLACKTOP.cost, `${before.coins} coins, short of Blacktop`);

  await jp.page.getByRole("button", { name: /^Unlock for/ }).click();
  await board(jp).waitFor();
  assert.match(await textOf(jp), /Blacktop 3v3 · /);
  const after = await profileOf(id);
  assert.equal(after.coins, before.coins - BLACKTOP.cost, "the balance didn't drop by the price once");
  assert.ok(after.purchased_cosmetics.includes(modeItem("blacktop")), "the mode isn't stored as owned");
  assertNoPageErrors(jp, "Blacktop bought");
  await jp.context.close();
});

test("when the coins were spent elsewhere before the click, the gate shows the refusal and Blacktop stays locked", async () => {
  const { jp, id } = await playerWith(browser(), {
    profile: { coins: BLACKTOP.cost },
    wins: MODE_UNLOCK_GAMES,
  });
  // The gate is a full-screen page with no header (playerWith waits for one): go there after.
  await jp.page.goto(appUrl("/blacktop?category=modern-day"));
  await gateText(jp);
  const unlock = jp.page.getByRole("button", { name: /^Unlock for/ });
  assert.ok(await unlock.isEnabled());
  await setProfile(id, { coins: BLACKTOP.cost - 1 });

  await unlock.click();
  await jp.page.getByText("Not enough coins", { exact: true }).waitFor();
  assert.equal(await jp.page.getByText("Locked mode", { exact: true }).count(), 1);
  assert.equal(await board(jp).count(), 0);
  const after = await profileOf(id);
  assert.equal(after.coins, BLACKTOP.cost - 1);
  assert.ok(!after.purchased_cosmetics.includes(modeItem("blacktop")));
  assertNoPageErrors(jp, "Blacktop refused");
  await jp.context.close();
});

test("a visitor can try Blacktop, locked for a new account: the draft starts with no gate", async () => {
  const jp = await visitorOn(browser(), "/blacktop?category=modern-day");
  await board(jp).waitFor();
  assert.match(await textOf(jp), /Blacktop 3v3 · /);
  assert.equal(await jp.page.getByText("Locked mode", { exact: true }).count(), 0);
  assertNoPageErrors(jp, "visitor Blacktop");
  await jp.context.close();
});

test("an unknown pool in the URL doesn't get a signed-in player past Blacktop's gate", async () => {
  const jp = await signedInPage(browser(), `${uniqueTag()} Unknown Pool GM`);
  await jp.page.goto(appUrl("/blacktop?category=no-such-pool"));
  await gateText(jp);
  assert.equal(await board(jp).count(), 0);
  assertNoPageErrors(jp, "Blacktop gate, unknown pool");
  await jp.context.close();
});

test("a family pool, always drafted in pairs, opens Package Deal for a signed-in player who hasn't opened it", async () => {
  const family = Array.from(FAMILY_POOLS)[0];
  assert.ok(family, "there are no family pools");
  const jp = await signedInPage(browser(), `${uniqueTag()} Family GM`);
  await jp.page.goto(appUrl(`/package-deal?category=${family}`));
  await board(jp).waitFor();
  assert.match(await textOf(jp), /Package Deal · /);
  assert.equal(await jp.page.getByText("Locked mode", { exact: true }).count(), 0);
  assertNoPageErrors(jp, "Package Deal family pool");
  await jp.context.close();
});

for (const { path, id } of GATED) {
  const m = modeUnlock(id)!;
  const after = modeUnlock(m.after!)!;
  test(`${path} shows a new signed-in player ${m.name}'s gate, opening from ${after.name}`, async () => {
    const jp = await signedInPage(browser(), `${uniqueTag()} New GM`);
    await jp.page.goto(appUrl(path));
    const text = await gateText(jp);
    await jp.page.getByRole("heading", { level: 1, name: m.name, exact: true }).waitFor();
    assert.match(
      text,
      new RegExp(
        `play ${MODE_UNLOCK_GAMES} ${after.name} ${playsWord(after.id, MODE_UNLOCK_GAMES)} to put ${m.name} on sale`,
      ),
    );
    assert.match(text, new RegExp(`: 0 of ${MODE_UNLOCK_GAMES}`));
    assertNoPageErrors(jp, `${path} gate`);
    await jp.context.close();
  });
}
