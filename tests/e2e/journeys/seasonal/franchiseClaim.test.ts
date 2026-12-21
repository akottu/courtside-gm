/**
 * Journey: claiming a player off the Franchise of the Month board on
 * /franchise (each card's "Claim for $N" posts { action: "claim" } to
 * /api/franchise). A player who can afford him signs him: the money left goes
 * down by his price, he's on their roster, and the lot is theirs. A player who
 * can't afford him gets a disabled button; one whose roster he wouldn't
 * improve can still buy him to cycle the spot (he leaves the board, the roster
 * stays the same); one someone else just claimed is refused with the app's message.
 *
 * Shared board: the app reads the real clock, so this is the real month's
 * board. Each test lists a lot of its own in a spot far past the board's
 * (as tests/api/franchise/claim.test.ts does), for a player not already on
 * the board, so the page shows exactly one card with his name; open lots are
 * taken off the board afterwards. Nothing on the shared board is asserted on.
 *
 * Invalid input doesn't apply through the screen: the page only claims lots
 * it was shown (unknown or malformed lot ids: tests/api/franchise/claim).
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { dayOfMonth, franchiseMonth, franchisePlayers, planClaim } from "@/domain/modes/franchise";
import { GM_ROSTER_SIZE } from "@/domain/modes/fullGm";
import { newLocalAccount, useLocalStack } from "../../../helpers/localSupabase";
import { appUrl, assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { dropOwnLots, insertTeam, lotOf, teamOf } from "../../../helpers/economyApi";
import { lotOnBoard, playerWith } from "../../../helpers/journeyFlows";

const browser = useBrowser();
const lots: string[] = [];
after(() => dropOwnLots(lots));

const stars = (ps: ReturnType<typeof franchisePlayers>) => ps.filter((p) => p.rating >= 85);

/** Opens /franchise and waits for the player's front office; returns the money it shows. */
async function openFranchise(jp: JourneyPage): Promise<number> {
  await jp.page.goto(appUrl("/franchise"));
  const office = jp.page.getByRole("region", { name: "Your front office" });
  const money = office.getByText(/^\$\d+$/).first();
  await money.waitFor();
  return Number((await money.innerText()).slice(1));
}

/** The board's card for a player (exactly one: the test's own lot). */
function cardOf(jp: JourneyPage, name: string) {
  return jp.page.locator("article").filter({ has: jp.page.getByText(name, { exact: true }) });
}

test("a player who can afford a star claims him: the money drops by his price, he's on their roster, and the lot is theirs", async () => {
  const { jp, id } = await playerWith(browser());
  const { lotId, month, player } = await lotOnBoard(lots, { pick: stars, startPrice: 20 });
  const money = await openFranchise(jp);
  assert.ok(money >= 20, `a new GM has $${money}, enough for $20`);
  const card = cardOf(jp, player.name);
  await card.getByRole("button", { name: "Claim for $20" }).click();

  await jp.page.getByRole("status").getByText(`Signed ${player.name} for $20`, { exact: false }).waitFor();
  const office = jp.page.getByRole("region", { name: "Your front office" });
  // At once, from the claim's answer: the page also reloads every 30 s, which would hide a stale view.
  await office.getByText(`$${money - 20}`, { exact: true }).waitFor({ timeout: 10_000 });
  await jp.page
    .getByRole("region", { name: "Your roster" })
    // His seat card (its name is on two lines, so by the card's button).
    .getByRole("button", { name: `${player.name}: see his full card` })
    .first()
    .waitFor({ timeout: 10_000 });
  assert.equal(await card.count(), 0, "he's off the board");

  assert.deepEqual(await lotOf(lotId), { claimed_by: id, price_paid: 20, dropped_at: null });
  const team = (await teamOf(month, id))!;
  assert.deepEqual(
    team.roster.map((l) => [l.player_id, l.paid]),
    [[player.id, 20]],
  );
  assert.equal(team.spent, 20);
  assertNoPageErrors(jp, "claim");
  await jp.context.close();
});

test("a player who can't afford a star sees how much more they need, the button is disabled, and nothing is claimed", async () => {
  const { jp, id } = await playerWith(browser());
  const { lotId, month, player } = await lotOnBoard(lots, { pick: stars, startPrice: 999 });
  const money = await openFranchise(jp);
  const button = cardOf(jp, player.name).getByRole("button", { name: `Need $${999 - money} more` });
  await button.waitFor();
  assert.equal(await button.isDisabled(), true);
  await button.click({ force: true });
  await jp.page.waitForTimeout(1500);
  assert.deepEqual(await lotOf(lotId), { claimed_by: null, price_paid: null, dropped_at: null });
  assert.deepEqual((await teamOf(month, id))?.roster ?? [], []);
  assertNoPageErrors(jp, "can't afford");
  await jp.context.close();
});

test("a player whose full roster a weak player wouldn't improve can still buy him to cycle the spot: paid, off the board, roster the same", async () => {
  const { jp, id } = await playerWith(browser());
  const month = franchiseMonth();
  const best = [...franchisePlayers()].sort((a, b) => b.rating - a.rating).slice(0, GM_ROSTER_SIZE);
  // With their seasons, as claims store them: without, three LeBron versions read as one LeBron three times,
  // and a weak small forward would then help.
  const roster = best.map((p) => ({ player_id: p.id, season: p.season, paid: 1, at: new Date().toISOString() }));
  await insertTeam(month, id, { joined_day: dayOfMonth(), roster, spent: GM_ROSTER_SIZE });
  const { lotId, player } = await lotOnBoard(lots, {
    // Only players this roster really doesn't want (the page's own rule), so the pick can't land on one it does.
    pick: (ps) => ps.filter((p) => p.rating < 60 && !planClaim(best, p)).reverse(),
    startPrice: 1,
    tier: "bench",
  });
  await openFranchise(jp);
  // The 13 best are over 100 power: the first visit celebrates Triple Digits. Close it to get to the board.
  await jp.page
    .getByRole("dialog", { name: /triple digits/i })
    .getByRole("button", { name: "Let's go" })
    .click();
  const card = cardOf(jp, player.name);
  await card.getByText("Wouldn't help you").waitFor();
  await card.getByRole("button", { name: "Cycle spot for $1" }).click();
  await jp.page.getByText(`Bought ${player.name} for $1. He's off the board, and his spot has someone new.`).waitFor();
  assert.deepEqual(await lotOf(lotId), { claimed_by: id, price_paid: 1, dropped_at: null });
  const team = (await teamOf(month, id))!;
  assert.deepEqual(
    team.roster.map((l) => l.player_id),
    best.map((p) => p.id),
  );
  assert.equal(team.spent, GM_ROSTER_SIZE + 1);
  assertNoPageErrors(jp, "wouldn't help");
  await jp.context.close();
});

test("a star someone else claims while the page is open is refused with the app's message and stays theirs", async () => {
  const { jp, id } = await playerWith(browser());
  const { lotId, month, player } = await lotOnBoard(lots, { pick: stars, startPrice: 20 });
  await openFranchise(jp);
  const claim = cardOf(jp, player.name).getByRole("button", { name: "Claim for $20" });
  await claim.waitFor();
  const rival = await newLocalAccount();
  const taken = await useLocalStack()
    .admin.from("franchise_lots")
    .update({ claimed_by: rival, price_paid: 20 })
    .eq("id", lotId)
    .select("id");
  assert.equal(taken.data?.length, 1, taken.error?.message);
  await claim.click();

  await jp.page.getByRole("status").getByText("Someone just claimed him. The board has a new player.").waitFor();
  assert.deepEqual(await lotOf(lotId), { claimed_by: rival, price_paid: 20, dropped_at: null });
  assert.deepEqual((await teamOf(month, id))?.roster ?? [], []);
  assertNoPageErrors(jp, "claimed first");
  await jp.context.close();
});
