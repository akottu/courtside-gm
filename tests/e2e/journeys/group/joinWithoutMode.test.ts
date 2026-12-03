/**
 * Journey: joining a game in a mode you haven't opened. Every mode but
 * Standard opens from the one before it (or is bought), and only the host
 * needs the mode to create a game; anyone with the link can join it and play
 * (src/server/groupOps.ts and src/server/matchServer.ts check the mode on
 * create, not on join). Each friend here is a new account with nothing but
 * Standard open, checked through /api/modes from their own browser.
 *
 * Sad: the same friend can't host the mode themselves. Invalid input: n/a
 * (joining takes only the link; broken links are in
 * tests/e2e/journeys/group/friendsGroup.test.ts and
 * tests/e2e/journeys/headToHead/friendChallenge.test.ts).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser } from "../../../helpers/journey";
import { useLocalStack } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import {
  createFriendGroup,
  createFriendMatch,
  getFromPage,
  groupMembers,
  groupStatus,
  lockInSealedList,
  matchWhen,
  newGm,
  pickPool,
  playMatchSide,
  ratingRow,
  standingsShown,
  takeSeat,
  type Gm,
} from "../../../helpers/playMatch";

const browser = useBrowser();

/** Starting-state check: the mode is still locked for this player, as their own browser reads it. */
async function assertLocked(gm: Gm, modeId: string): Promise<void> {
  const res = await getFromPage(gm.jp, "/api/modes");
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const mode = (res.json as { modes: { id: string; unlocked: boolean }[] }).modes.find((m) => m.id === modeId);
  assert.equal(mode?.unlocked, false, `${modeId} is open for the friend: ${JSON.stringify(mode)}`);
}

test("a friend who hasn't opened Sealed List takes a seat in the host's Sealed List and plays it to the result", async () => {
  // Starting state: the host (Sealed List open) has a 2-GM Sealed List; the friend has only Standard open.
  const host = await newGm(browser());
  await openModes(host.id, "sealed-list");
  const friend = await newGm(browser());
  await assertLocked(friend, "sealed-list");
  const id = await createFriendGroup(host, 2, "Sealed List", "Modern Day");

  // Action: the friend takes a seat, the host fills the other with a CPU and starts, and the friend hands in a list.
  await takeSeat(friend, id);
  await host.jp.page.getByText("+ Add CPU", { exact: true }).click();
  await host.jp.page.getByRole("button", { name: "Start", exact: true }).click();
  await friend.jp.page.getByRole("heading", { level: 1, name: "Submit your sealed list" }).waitFor();
  await lockInSealedList(friend, 0);

  // Ending state: the friend sees the standings with themself in them, and is stored as placed in a finished group.
  const shown = await standingsShown(friend.jp, "friend");
  assert.ok(
    shown.some((row) => row.endsWith(` ${friend.name}`)),
    `${friend.name} not in ${JSON.stringify(shown)}`,
  );
  assert.equal(await groupStatus(id), "done");
  const seat = (await groupMembers(id)).find((m) => m.user_id === friend.id);
  assert.ok(seat && seat.submitted && seat.place !== null, `friend's seat: ${JSON.stringify(seat)}`);
  assertNoPageErrors(friend.jp, "friend's Sealed List");
  await host.jp.context.close();
  await friend.jp.context.close();
});

test("a friend who hasn't opened Deficit joins the host's Deficit match from /play/friends and plays it to the result, rated as Deficit", async () => {
  // Starting state: the host (Deficit open) made a Deficit match for anyone with the link; the friend has only Standard open.
  const host = await newGm(browser());
  await openModes(host.id, "deficit");
  const friend = await newGm(browser());
  await assertLocked(friend, "deficit");
  const id = await createFriendMatch(host, "Round by round", "Deficit");
  await friend.jp.page.goto(appUrl(`/match/${id}`));

  // Action: the friend joins, and both play the draft out.
  await friend.jp.page.getByRole("button", { name: "Join the draft" }).click();
  const [h, f] = await Promise.all([playMatchSide(host, "bid", "host"), playMatchSide(friend, "pass", "friend")]);

  // Ending state: opposite results by the same score, the friend stored as the guest, and a Deficit rating for them.
  assert.notEqual(h.won, f.won, `host saw "${h.headline}", friend saw "${f.headline}"`);
  assert.equal(h.score, f.score);
  const m = await matchWhen(id, (r) => r.guest_rating_after !== null, "rated");
  assert.equal(m.status, "done");
  assert.equal(m.format, "rounds");
  assert.equal(m.guest_id, friend.id);
  const rating = await ratingRow(friend.id, "deficit");
  assert.deepEqual(
    rating && { wins: rating.wins, losses: rating.losses },
    f.won ? { wins: 1, losses: 0 } : { wins: 0, losses: 1 },
  );
  assertNoPageErrors(friend.jp, "friend's Deficit match");
  await host.jp.context.close();
  await friend.jp.context.close();
});

test("a friend who hasn't opened Sealed List can't host one: Custom Game says it's locked and no group is made", async () => {
  // Starting state: a player with only Standard open, on Custom Game with Sealed List picked.
  const friend = await newGm(browser());
  await assertLocked(friend, "sealed-list");
  await friend.jp.page.goto(appUrl("/play/friends"));
  await friend.jp.page.getByRole("button", { name: /Sealed List$/ }).click();
  await friend.jp.page.getByRole("button", { name: "2", exact: true }).click();
  // A pool they have, so the only thing in the way is the mode.
  await pickPool(friend.jp.page, "Modern Day");

  // Action: create it.
  await friend.jp.page.getByRole("button", { name: "Create Sealed List & get invite link" }).click();

  // Ending state: the server's refusal on the page, still on Custom Game, and no group hosted by them.
  await friend.jp.page.getByText(/^Sealed List is locked: play Nomination to unlock it/).waitFor();
  assert.equal(new URL(friend.jp.page.url()).pathname, "/play/friends");
  const { data, error } = await useLocalStack().admin.from("group_matches").select("id").eq("host_id", friend.id);
  assert.equal(error, null);
  assert.deepEqual(data, []);
  assertNoPageErrors(friend.jp, "locked Sealed List");
  await friend.jp.context.close();
});
