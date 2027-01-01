/**
 * Journey: the home page's Monthly Franchise card, "Your team" (FranchiseMyTeam). A player with no team this month
 * sees an empty court with five open spots and a line saying how to start one; a player with a team sees
 * their starting five on the court.
 *
 * Invalid input doesn't apply: the card reads only the player's own team.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayOfMonth, franchiseMonth, franchisePlayers } from "@/domain/modes/franchise";
import { assertNoPageErrors, useBrowser, type JourneyPage } from "../../../helpers/journey";
import { insertTeam } from "../../../helpers/economyApi";
import { playerWith } from "../../../helpers/journeyFlows";

const browser = useBrowser();

/** Opens the home card's "Your team". */
async function openYourTeam(jp: JourneyPage) {
  const card = jp.page.getByRole("region", { name: /^Monthly Franchise/ });
  await card.getByRole("button", { name: /^Your team/ }).click();
  return card;
}

test("a player with no team this month sees an empty court, five open spots, and how to start a team", async () => {
  const { jp } = await playerWith(browser(), { path: "/" });
  const card = await openYourTeam(jp);
  await card.getByText("No team yet · claim a player off the board to start one").waitFor();
  // The hint shows at once; the court waits for the pool data, so wait for its first spot before counting.
  await card.getByText("Open", { exact: true }).first().waitFor();
  assert.equal(await card.getByText("Open", { exact: true }).count(), 5, "the five starting spots are open");
  assertNoPageErrors(jp, "no Franchise team");
  await jp.context.close();
});

test("a player with a team sees their five on the court, with no spot left open", async () => {
  const { jp, id } = await playerWith(browser(), { path: "/" });
  const picks = [...franchisePlayers()].sort((a, b) => b.rating - a.rating).slice(0, 5);
  const roster = picks.map((p) => ({ player_id: p.id, season: p.season, paid: 2, at: new Date().toISOString() }));
  await insertTeam(franchiseMonth(), id, { joined_day: dayOfMonth(), roster, spent: 10 });
  await jp.page.reload();
  const card = await openYourTeam(jp);
  // Each card shows his surname (the court's cards are small; a phone and a wide screen each have their own copy of
  // the name, so only the one on screen counts); the seating itself is seatGm's (its own tests).
  for (const p of picks)
    await card.getByText(p.name.split(" ").slice(-1)[0], { exact: false }).locator("visible=true").first().waitFor();
  assert.equal(await card.getByText("Open", { exact: true }).count(), 0, "no starting spot is open");
  assertNoPageErrors(jp, "Franchise team on the court");
  await jp.context.close();
});
