/**
 * Journey: a sealed-list match between two players. The host sets up a
 * Standard game with "Sealed list" bidding on New game's "A friend"; a friend joins
 * from the link in their own browser; each fills in and locks in a list on
 * every player in the pool; once both lists are in, the draft plays out on
 * the server and both screens show the result.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import {
  createFriendMatch,
  lockInSealedList,
  matchResultOn,
  matchWhen,
  newGm,
  ratingRow,
  storedMatch,
  type Gm,
} from "../../../helpers/playMatch";
import { STARTING_BUDGET } from "@/domain/types";

const browser = useBrowser();

/** Starting state: a sealed match the host made on New game, joined by a friend; both on its list screen. */
async function joinedSealedMatch(): Promise<{ host: Gm; friend: Gm; id: string }> {
  const host = await newGm(browser());
  const friend = await newGm(browser());
  const id = await createFriendMatch(host, "Sealed list");
  await friend.jp.page.goto(appUrl(`/match/${id}`));
  await friend.jp.page.getByRole("button", { name: "Join the draft" }).click();
  for (const p of [host, friend]) await p.jp.page.getByRole("button", { name: "Lock in my list" }).waitFor();
  return { host, friend, id };
}

async function listsOf(matchId: string) {
  const { data, error } = await useLocalStack()
    .admin.from("match_bids")
    .select("user_id, list")
    .eq("match_id", matchId);
  if (error) throw new Error(`match_bids: ${error.message}`);
  return (data ?? []) as { user_id: string; list: { player_id: number; passed: boolean; amount: number }[] }[];
}

test("both players lock in sealed lists: the draft plays out and both see the same result, stored with both ratings", async () => {
  const { host, friend, id } = await joinedSealedMatch();

  // Action: each locks in a list (different players, so they don't tie on all five).
  await lockInSealedList(host, 0);
  await lockInSealedList(friend, 5);

  // Ending state on screen: one won, the other lost, by the same score.
  const [h, f] = await Promise.all([matchResultOn(host), matchResultOn(friend)]);
  assert.notEqual(h.won, f.won, `host saw "${h.headline}", friend saw "${f.headline}"`);
  assert.equal(h.score, f.score);

  // Ending state stored: done, the winner shown, both lists kept, both ratings moved.
  const m = await matchWhen(id, (r) => r.host_rating_after !== null && r.guest_rating_after !== null, "rated");
  assert.equal(m.status, "done");
  assert.equal(m.format, "sealed");
  assert.equal(m.winner_id, h.won ? host.id : friend.id);
  assert.equal(
    `${Math.max(m.series!.userWins, m.series!.cpuWins)}-${Math.min(m.series!.userWins, m.series!.cpuWins)}`,
    h.score,
  );
  assert.deepEqual((await listsOf(id)).map((l) => l.user_id).sort(), [host.id, friend.id].sort());
  const winner = h.won ? host : friend;
  const loser = h.won ? friend : host;
  assert.equal((await ratingRow(winner.id, "standard"))?.wins, 1);
  assert.equal((await ratingRow(loser.id, "standard"))?.losses, 1);
  assertNoPageErrors(host.jp, "host at the result");
  assertNoPageErrors(friend.jp, "friend at the result");
  await host.jp.context.close();
  await friend.jp.context.close();
});

test("with only one list in, nothing is decided: the player who locked in sees it locked and waits, and the match stays open", async () => {
  const { host, friend, id } = await joinedSealedMatch();

  // Action: only the host locks in.
  await lockInSealedList(host, 0);

  // Ending state: the host's list is shown locked (no Lock in), the friend still has theirs to do, no result.
  await host.jp.page.getByText("Your list is locked in.").waitFor();
  await host.jp.page.getByText(`${friend.name} hasn't submitted yet`).waitFor();
  assert.equal(await host.jp.page.getByRole("button", { name: "Lock in my list" }).count(), 0);
  await friend.jp.page.getByText(`${host.name} has locked in their list`).waitFor();
  const m = await storedMatch(id);
  assert.equal(m.status, "active");
  assert.equal(m.winner_id, null);
  assert.deepEqual(
    (await listsOf(id)).map((l) => l.user_id),
    [host.id],
  );
  assertNoPageErrors(host.jp, "one list in");
  await host.jp.context.close();
  await friend.jp.context.close();
});

test("a bid typed over the budget is cut to the budget on the list, and that's what is locked in", async () => {
  const { host, friend, id } = await joinedSealedMatch();
  const first = friend.jp.page.getByRole("textbox", { name: /^Bid on / }).first();

  // Action: the friend types $999 on the first player, then locks in.
  await first.fill("999");

  // Ending state: the field shows the budget, and the stored list bids the budget on him.
  assert.equal(await first.inputValue(), String(STARTING_BUDGET));
  await friend.jp.page.getByText(new RegExp(`^Listed \\$${STARTING_BUDGET} across`)).waitFor();
  await friend.jp.page.getByRole("button", { name: "Lock in my list" }).click();
  await friend.jp.page.getByRole("button", { name: "Yes, lock it in" }).click();
  await friend.jp.page.getByText("Your list is locked in.").waitFor();
  const [list] = (await listsOf(id)).filter((l) => l.user_id === friend.id);
  assert.ok(list, "the friend's list wasn't stored");
  const bids = list.list.filter((b) => !b.passed && b.amount > 0);
  assert.equal(bids.length, 1, `stored bids: ${JSON.stringify(bids)}`);
  assert.equal(bids[0].amount, STARTING_BUDGET);
  assertNoPageErrors(friend.jp, "over-budget bid");
  await host.jp.context.close();
  await friend.jp.context.close();
});
