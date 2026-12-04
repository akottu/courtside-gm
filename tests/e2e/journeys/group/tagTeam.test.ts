/**
 * Journey: Tag Team against the CPU (/tag-team, then the group page): you and
 * a CPU partner against two CPU GMs. The player bids $1 on each player as he
 * comes up (the CPUs answer at once) until the series is played, and the
 * winning team shown is the one stored.
 *
 * The player starts with the mode open (`openModes`, as a purchase leaves
 * them). Sad and invalid paths: n/a here. The page takes no input; the locked
 * screen is in play/modeGate.test.ts, and refusals are in
 * tests/api/group/tagVsCpus.test.ts and team.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import { idInUrl, newGm } from "../../../helpers/playMatch";

const browser = useBrowser();

test("a player plays Tag Team with a CPU partner: they bid each player through, and the winning team shown is stored", async () => {
  // Starting state: a signed-in player with Tag Team open, on its page.
  const p = await newGm(browser());
  await openModes(p.id, "tag-team");
  await p.jp.page.goto(appUrl("/tag-team"));
  await p.jp.page.getByRole("button", { name: "Play vs CPUs" }).click();
  await p.jp.page.waitForURL(/\/group\/[0-9a-f-]{36}$/);
  const id = idInUrl(p.jp.page, "group");

  // Action: $1 on every player that comes up (or $0 once broke), until the result shows.
  // The result box (a player's accolades can say "Champion" too).
  const champion = p.jp.page.getByRole("region", { name: "Champion" });
  const bid = p.jp.page.getByRole("button", { name: /^Bid \$\d+$/ });
  let bids = 0;
  for (let i = 0; i < 80 && !(await champion.isVisible().catch(() => false)); i++) {
    if (await bid.isVisible().catch(() => false)) {
      await p.jp.page.getByRole("button", { name: "1", exact: true }).click();
      await bid.click();
      bids++;
      await bid.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => {
        // The next player can come up straight away; the loop looks again either way.
      });
    } else await p.jp.page.waitForTimeout(500);
  }
  await champion.waitFor({ timeout: 30_000 });
  assert.ok(bids > 0, "bid on at least one player");

  // Ending state: the winning team shown is the stored one, from a team draft.
  const shown = (await champion.locator("p").nth(1).innerText()).trim();
  const { data, error } = await useLocalStack()
    .admin.from("group_matches")
    .select("mode, status, state, results")
    .eq("id", id)
    .single();
  if (error) throw new Error(`group_matches: ${error.message}`);
  const row = data as { mode: string; status: string; state: { teams: number[] }; results: { champion: number } };
  assert.deepEqual([row.mode, row.status], ["tag-team", "done"]);
  const team = row.state.teams[row.results.champion];
  assert.match(shown, new RegExp(`^Team ${team + 1}`));
  assertNoPageErrors(p.jp, "Tag Team");
  await p.jp.context.close();
});
