/**
 * Journey: Tag Team against the CPU (/tag-team, then the group page): you and
 * a CPU partner against two CPU GMs. The player bids $1 on each player as he
 * comes up (the CPUs answer at once) until the series is played, and the
 * result shown (one series, as in a 1v1) is the stored one, from their side.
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

test("a player plays Tag Team with a CPU partner: they bid each player through, and the one series' result shown is the stored one", async () => {
  // Starting state: a signed-in player with Tag Team open, on its page.
  const p = await newGm(browser());
  await openModes(p.id, "tag-team");
  await p.jp.page.goto(appUrl("/tag-team"));
  await p.jp.page.getByRole("button", { name: "Play vs CPUs" }).click();
  await p.jp.page.waitForURL(/\/group\/[0-9a-f-]{36}$/);
  const id = idInUrl(p.jp.page, "group");

  // Action: $1 on every player that comes up (or $0 once broke), until the result shows.
  const result = p.jp.page.getByText(/^Your team (won|lost) the series/);
  const bid = p.jp.page.getByRole("button", { name: /^Bid \$\d+$/ });
  let bids = 0;
  for (let i = 0; i < 240 && !(await result.isVisible().catch(() => false)); i++) {
    if (await bid.isVisible().catch(() => false)) {
      await p.jp.page.getByRole("button", { name: "1", exact: true }).click();
      await bid.click();
      bids++;
      await bid.waitFor({ state: "hidden", timeout: 10_000 }).catch(() => {
        // The next player can come up straight away; the loop looks again either way.
      });
    } else await p.jp.page.waitForTimeout(500);
  }
  await result.waitFor({ timeout: 30_000 });
  assert.ok(bids > 0, "bid on at least one player");

  // Ending state: one series between the two teams, and the result shown is the stored one from your side.
  const shown = (await result.innerText()).trim();
  const { data, error } = await useLocalStack()
    .admin.from("group_matches")
    .select("mode, status, state, results")
    .eq("id", id)
    .single();
  if (error) throw new Error(`group_matches: ${error.message}`);
  const row = data as {
    mode: string;
    status: string;
    state: { teams: number[]; seats: { userId: string }[] };
    results: { champion: number; rounds: unknown[][] };
  };
  assert.deepEqual(
    [row.mode, row.status, row.results.rounds.length, row.results.rounds[0].length],
    ["tag-team", "done", 1, 1],
  );
  const mySeat = row.state.seats.findIndex((s) => s.userId === p.id);
  const iWon = row.state.teams[row.results.champion] === row.state.teams[mySeat];
  assert.equal(shown.startsWith(iWon ? "Your team won" : "Your team lost"), true, shown);
  assertNoPageErrors(p.jp, "Tag Team");
  await p.jp.context.close();
});
