/**
 * Journey: Read the Room against seven CPU GMs (/read-the-room, then the
 * group page), one player at a time: the screen says the middle bid wins, the
 * player bids on the first player up, the CPUs answer at once, and the "Last
 * player" card shows every bid with the stored winner's marked as the middle.
 *
 * The player starts with the mode open (`openModes`, as a purchase leaves
 * them). Sad and invalid paths: n/a here. The page takes no input beyond the
 * bid; the locked screen is in play/modeGate.test.ts, and refusals are in
 * tests/api/group/sealedVsCpusRoom.test.ts and bid.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GroupState } from "@/domain/pvp/groupDraft";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import { idInUrl, newGm } from "../../../helpers/playMatch";

const browser = useBrowser();

test("a player bids on Read the Room's first player against seven CPUs: every bid is shown, the stored middle one marked as the winner", async () => {
  // Starting state: a signed-in player with Read the Room open, on its page.
  const p = await newGm(browser());
  await openModes(p.id, "read-the-room");
  await p.jp.page.goto(appUrl("/read-the-room"));
  await p.jp.page.getByRole("button", { name: "Play vs CPUs" }).click();
  await p.jp.page.waitForURL(/\/group\/[0-9a-f-]{36}$/);
  const id = idInUrl(p.jp.page, "group");
  await p.jp.page.getByText("The middle bid wins, not the highest.").waitFor();

  // Action: $3 on the first player up.
  await p.jp.page.getByRole("button", { name: "3", exact: true }).click();
  await p.jp.page.getByRole("button", { name: "Bid $3" }).click();

  // Ending state: the stored first player was settled with every GM's bid, and the card shows them.
  const reveal = p.jp.page.getByRole("region", { name: "The last player" });
  await reveal.waitFor({ timeout: 30_000 });
  const { data, error } = await useLocalStack()
    .admin.from("group_matches")
    .select("mode, format, state")
    .eq("id", id)
    .single();
  if (error) throw new Error(`group_matches: ${error.message}`);
  const row = data as { mode: string; format: string; state: GroupState };
  assert.deepEqual([row.mode, row.format, row.state.rule], ["read-the-room", "rounds", "median"]);
  const h = row.state.history[0];
  await reveal.getByText(h.player.name, { exact: false }).first().waitFor();
  const shownBids = await reveal.getByRole("list", { name: "Bids from low to high" }).getByRole("listitem").count();
  assert.equal(shownBids, h.bids.filter((b) => !b.passed).length, "one card per bid made");
  if (h.how === "bid") {
    const winner = reveal.getByRole("listitem").filter({ hasText: "Middle · wins" });
    assert.equal(await winner.count(), 1);
    const name =
      h.winner === row.state.seats.findIndex((s) => s.userId === p.id) ? "You" : row.state.seats[h.winner!].name;
    assert.match(
      await winner.innerText(),
      new RegExp(`\\$${h.amountPaid}[\\s\\S]*${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
    );
  }
  assertNoPageErrors(p.jp, "Read the Room");
  await p.jp.context.close();
});
