/**
 * Journey: in a head-to-head draft, both rosters on /match/<id> show each player's team chemistry, as every
 * solo draft board does: teammates get "Chemistry +2" in their adjustments (tap the net for which). It was
 * already in both teams' power; the cards didn't show it.
 *
 * Starting state: a round-by-round match between two GMs with two teammates already on each roster, stored
 * directly. Sad: a player with no teammate on his roster gets no chemistry. Invalid input: n/a, nothing typed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { DraftState } from "@/domain/draft/draft";
import type { Player, RosterEntry } from "@/domain/types";
import { getPool } from "@/domain/players/pools";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { activeMatch } from "../../../helpers/matchApi";
import { newGm } from "../../../helpers/playMatch";

const browser = useBrowser();

/** Two players from the same franchise in `pool` (none of `skipTeams`), and one from another franchise. */
function teammatesAndLoner(pool: Player[], skipTeams: string[]): { pair: [Player, Player]; loner: Player } {
  const byTeam = new Map<string, Player[]>();
  for (const p of pool) byTeam.set(p.teams[0], [...(byTeam.get(p.teams[0]) ?? []), p]);
  const team = Array.from(byTeam.keys()).find((t) => !skipTeams.includes(t) && byTeam.get(t)!.length >= 2)!;
  const [a, b] = byTeam.get(team)!;
  // Chemistry is per roster: he only needs no teammate on his own.
  const loner = pool.find((p) => p.teams[0] !== team && !skipTeams.includes(p.teams[0]))!;
  return { pair: [a, b], loner };
}

const entry = (player: Player): RosterEntry => ({ player, paid: 2, userBid: 2, cpuBid: 1 });

test("both rosters show chemistry on teammates' cards, and none on a player with no teammate", async () => {
  const host = await newGm(browser());
  const guest = await newGm(browser());
  const match = await activeMatch(host.id, guest.id);
  const pool = getPool(match.category) as Player[];
  const mine = teammatesAndLoner(pool, []);
  const theirs = teammatesAndLoner(pool, [mine.pair[0].teams[0], mine.loner.teams[0]]);
  const state = match.state as DraftState;
  state.userRoster = [entry(mine.pair[0]), entry(mine.pair[1]), entry(mine.loner), null, null];
  state.cpuRoster = [entry(theirs.pair[0]), entry(theirs.pair[1]), entry(theirs.loner), null, null];
  const { error } = await useLocalStack().admin.from("matches").update({ state }).eq("id", match.id);
  if (error) throw new Error(error.message);

  const page = host.jp.page;
  await page.goto(appUrl(`/match/${match.id}`));
  // One roster at a time, each starter a card on the court: yours first, then theirs from its tab.
  const chemistry = page.getByRole("button", { name: /Chemistry \+2/ });
  const lonerHasNone = async (loner: Player) => {
    const card = page
      .locator("div")
      .filter({ has: page.getByRole("button", { name: `${loner.name}: see his full card` }) })
      .last(); // the innermost: the card itself, not a container around the court
    assert.equal(await card.getByRole("button", { name: /Chemistry/ }).count(), 0, `${loner.name} has no teammate`);
  };
  await chemistry.first().waitFor();
  assert.equal(await chemistry.count(), 2, "two teammates on your roster");
  await lonerHasNone(mine.loner);
  await page
    .getByRole("tab", { name: /Roster/ })
    .nth(1)
    .click();
  await page.getByRole("button", { name: `${theirs.loner.name}: see his full card` }).waitFor();
  assert.equal(await chemistry.count(), 2, "two teammates on theirs");
  await lonerHasNone(theirs.loner);
  assertNoPageErrors(host.jp, "roster chemistry");
});
