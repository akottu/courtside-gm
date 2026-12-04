/**
 * Journey: Read the Room against seven CPU GMs (/read-the-room, then the
 * group page): the player hands in a sealed list, the median rule settles the
 * draft at once (the CPUs' lists are already in), and the round robin's
 * champion shown is the one stored.
 *
 * The player starts with the mode open (`openModes`, as a purchase leaves
 * them). Sad and invalid paths: n/a here. The page takes no input; the locked
 * screen is in play/modeGate.test.ts, and refusals are in
 * tests/api/group/sealedVsCpusRoom.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import { idInUrl, newGm } from "../../../helpers/playMatch";

const browser = useBrowser();

test("a player plays Read the Room against seven CPUs: their list in, the median draft and round robin play out, and the champion shown is stored", async () => {
  // Starting state: a signed-in player with Read the Room open, on its page.
  const p = await newGm(browser());
  await openModes(p.id, "read-the-room");
  await p.jp.page.goto(appUrl("/read-the-room"));
  await p.jp.page.getByRole("button", { name: "Play vs CPUs" }).click();
  await p.jp.page.waitForURL(/\/group\/[0-9a-f-]{36}$/);
  const id = idInUrl(p.jp.page, "group");

  // Action: $3 on each of the first five players, $0 on the rest, and lock it in.
  await p.jp.page
    .getByText(/the median bid wins/i)
    .first()
    .waitFor();
  const inputs = p.jp.page.getByRole("textbox", { name: /^Bid on / });
  await inputs.first().waitFor();
  for (let i = 0; i < 5; i++) await inputs.nth(i).fill("3");
  await p.jp.page.getByRole("button", { name: "Lock in my list" }).click();
  await p.jp.page.getByRole("button", { name: "Yes, lock it in" }).click();

  // Ending state: the champion on screen is the stored one, and the stored draft is a median draft.
  // The result box (a player's accolades can say "Champion" too).
  const champion = p.jp.page.getByRole("region", { name: "Champion" });
  await champion.waitFor({ timeout: 30_000 });
  const shown = (await champion.locator("p").nth(1).innerText()).trim();
  const { data, error } = await useLocalStack()
    .admin.from("group_matches")
    .select("mode, status, state, results")
    .eq("id", id)
    .single();
  if (error) throw new Error(`group_matches: ${error.message}`);
  const row = data as {
    mode: string;
    status: string;
    state: { rule?: string; seats: { userId: string; name: string }[] };
    results: { champion: number };
  };
  assert.deepEqual([row.mode, row.status, row.state.rule], ["read-the-room", "done", "median"]);
  const champ = row.state.seats[row.results.champion];
  assert.equal(shown, champ.userId === p.id ? "You!" : champ.name);
  assertNoPageErrors(p.jp, "Read the Room");
  await p.jp.context.close();
});
