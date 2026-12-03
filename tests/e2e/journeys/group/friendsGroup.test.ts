/**
 * Journey: a group game among friends. The host sets one up on /play/friends
 * (they run it; Custom Game hosts don't take a seat), players join from the
 * link in their own browsers (signed in, or as a guest by name), the host
 * fills the last seat with a CPU and starts, everyone plays, and the results
 * are the same on every screen and as stored. Custom Game's group games are
 * Sealed List (everyone hands in a list, then a round robin) and The Cut
 * (each round everyone drafts against the same CPU, lowest score cut); the
 * host needs the mode open to create one, the players joining don't
 * (tests/e2e/journeys/group/joinWithoutMode.test.ts).
 *
 * The lobby and not-found screens on their own: tests/e2e/journeys/pages/headToHead.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl, assertNoPageErrors, useBrowser, visitorPage, type JourneyPage } from "../../../helpers/journey";
import { uniqueTag } from "../../../helpers/localSupabase";
import { openModes } from "../../../helpers/modes";
import {
  championShown,
  createFriendGroup,
  cutStandingsShown,
  cutWinnerShown,
  groupMembers,
  groupStatus,
  guestJoins,
  lockInSealedList,
  newGm,
  playCutSeat,
  postFromPage,
  standingsShown,
  takeSeat,
  type Gm,
  type GroupMemberStored,
} from "../../../helpers/playMatch";

const browser = useBrowser();
const POOL = "Modern Day";

/** Starting state: a new player who has Sealed List open (bought), so they can host one. */
async function sealedListHost(): Promise<Gm> {
  const host = await newGm(browser());
  await openModes(host.id, "sealed-list");
  return host;
}
const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

/** Action on the host's lobby: fill the next empty seat with a CPU; resolves once the seat shows it. */
async function addCpu(host: JourneyPage, seatsFilled: number, size: number): Promise<void> {
  await host.page.getByText("+ Add CPU", { exact: true }).click();
  await host.page.getByRole("heading", { level: 1, name: `${seatsFilled + 1} of ${size} GMs in` }).waitFor();
}

/** Ending-state checks shared by the finished drafts: every screen shows the stored champion and standings. */
async function assertSameResultsEverywhere(groupId: string, viewers: { jp: JourneyPage; seat: string | null }[]) {
  // The screens first: each waits for the results to arrive.
  const shown = await Promise.all(viewers.map((v, i) => standingsShown(v.jp, i === 0 ? "host" : `seat ${i}`)));
  const members = await groupMembers(groupId);
  assert.equal(await groupStatus(groupId), "done");
  assert.ok(
    members.every((m) => m.place !== null),
    `places: ${JSON.stringify(members)}`,
  );
  const champion = members.find((m) => m.place === 1) as GroupMemberStored;
  assert.ok(champion, "no champion stored");
  const stored = members.map((m) => `${ordinal(m.place!)} ${m.name}`).sort();
  for (const s of shown) assert.deepEqual(s, shown[0], "two screens show different standings");
  assert.deepEqual([...shown[0]].sort(), stored, "the standings shown aren't the ones stored");
  for (const v of viewers) {
    const champ = await championShown(v.jp);
    assert.equal(champ, v.seat === champion.user_id ? "You!" : champion.name);
    assertNoPageErrors(v.jp, "results");
  }
}

test("a host, two signed-in friends, a guest and a CPU play a Sealed List: everyone sees the same champion and standings, as stored", async () => {
  // Starting state: the host's 4-GM Sealed List, two friends and a guest seated, a CPU in the last seat.
  const host = await sealedListHost();
  const a = await newGm(browser());
  const b = await newGm(browser());
  const id = await createFriendGroup(host, 4, "Sealed List", POOL);
  await takeSeat(a, id);
  await takeSeat(b, id);
  const guestName = `G${uniqueTag().slice(1, 9)}`;
  const guest = { jp: await guestJoins(browser(), id, guestName) };
  await host.jp.page.getByRole("heading", { level: 1, name: "3 of 4 GMs in" }).waitFor();
  await addCpu(host.jp, 3, 4);
  await host.jp.page.getByRole("button", { name: "Start", exact: true }).click();
  for (const p of [a, b, guest])
    await p.jp.page.getByRole("heading", { level: 1, name: "Submit your sealed list" }).waitFor();

  // Action: the three people lock in their lists (different players each).
  await lockInSealedList(a, 0);
  await lockInSealedList(b, 5);
  await lockInSealedList(guest, 10);

  // Ending state: the draft is done and every screen, the host's too, shows the same results.
  const guestId = (await groupMembers(id)).find((m) => m.name === guestName)!.user_id;
  await assertSameResultsEverywhere(id, [
    { jp: host.jp, seat: null },
    { jp: a.jp, seat: a.id },
    { jp: b.jp, seat: b.id },
    { jp: guest.jp, seat: guestId },
  ]);
  for (const p of [host.jp, a.jp, b.jp, guest.jp]) await p.context.close();
});

test("two friends and a CPU play The Cut to the last one standing, drafting every round they're in: everyone sees the same winner and standings, as stored", async () => {
  // Starting state: the host's 3-GM game of The Cut, two friends seated, a CPU in the last seat, started.
  const host = await newGm(browser());
  await openModes(host.id, "group-gauntlet");
  const a = await newGm(browser());
  const b = await newGm(browser());
  const id = await createFriendGroup(host, 3, "The Cut", POOL);
  await takeSeat(a, id);
  await takeSeat(b, id);
  await host.jp.page.getByRole("heading", { level: 1, name: "2 of 3 GMs in" }).waitFor();
  await addCpu(host.jp, 2, 3);
  await host.jp.page.getByRole("button", { name: "Start", exact: true }).click();

  // Action: both friends play every round they're still in (each round's draft against its CPU), moving differently.
  const [ra, rb] = await Promise.all([playCutSeat(a, "bid", "friend A"), playCutSeat(b, "pass", "friend B")]);

  // Ending state: done, every person placed, and every screen (the host's too) shows the same winner and standings.
  assert.ok(ra.rounds >= 1 && rb.rounds >= 1, `rounds played: ${ra.rounds}, ${rb.rounds}`);
  const viewers: [JourneyPage, Gm | null][] = [
    [host.jp, null],
    [a.jp, a],
    [b.jp, b],
  ];
  const winners = await Promise.all(viewers.map(([jp], i) => cutWinnerShown(jp, i === 0 ? "host" : `seat ${i}`)));
  assert.equal(await groupStatus(id), "done");
  const members = await groupMembers(id);
  assert.equal(members.length, 3);
  assert.ok(
    members.every((m) => m.place !== null),
    `places: ${JSON.stringify(members)}`,
  );
  const top = members.find((m) => m.place === 1) as GroupMemberStored;
  const stored = members.map((m) => `${ordinal(m.place!)} ${m.name}`).sort();
  const shown = await Promise.all(viewers.map(([jp, gm]) => cutStandingsShown(jp, gm?.name ?? null)));
  for (const s of shown) assert.deepEqual(s, shown[0], "two screens show different standings");
  assert.deepEqual([...shown[0]].sort(), stored, "the standings shown aren't the ones stored");
  viewers.forEach(([jp, gm], i) => {
    assert.equal(winners[i], gm?.id === top.user_id ? "You!" : top.name, `screen ${i}'s winner`);
    assertNoPageErrors(jp, "The Cut results");
  });
  for (const p of [host.jp, a.jp, b.jp]) await p.context.close();
});

test(
  "a new player who leaves the pool on Random creates a Sealed List on a pool they can play",
  { todo: "violations.md: Custom Game's random group pool can be one the player hasn't unlocked" },
  async () => {
    // Starting state: a new player (one pool unlocked) with Sealed List open, on Custom Game, the page's random
    // draw fixed, so the pick is the same every run (CustomGameSetup draws with pickRandomPool → Math.random).
    const host = await sealedListHost();
    await host.jp.page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await host.jp.page.goto(appUrl("/play/friends"));
    await host.jp.page.getByRole("button", { name: /Sealed List$/ }).click();
    await host.jp.page.getByRole("button", { name: "4", exact: true }).click();

    // Action: create it with the pool left on Random.
    await host.jp.page.getByRole("button", { name: "Create Sealed List & get invite link" }).click();

    // Ending state: the lobby of a new group, not an error.
    try {
      const outcome = await Promise.race([
        host.jp.page.waitForURL(/\/group\/[0-9a-f-]{36}$/).then(() => "lobby"),
        host.jp.page
          .getByText("You haven't unlocked that pool yet.", { exact: true })
          .waitFor()
          .then(() => "refused: You haven't unlocked that pool yet."),
      ]);
      assert.equal(outcome, "lobby");
      await host.jp.page.getByRole("heading", { level: 1, name: "0 of 4 GMs in" }).waitFor();
    } finally {
      await host.jp.context.close();
    }
  },
);

test("a seated player who isn't the host can't start the draft: no Start on their lobby, the server refuses it, the group keeps waiting", async () => {
  // Starting state: a lobby with two friends seated; the host is offered Start.
  const host = await sealedListHost();
  const a = await newGm(browser());
  const b = await newGm(browser());
  const id = await createFriendGroup(host, 4, "Sealed List", POOL);
  await takeSeat(a, id);
  await takeSeat(b, id);
  await host.jp.page.getByRole("button", { name: "Start with 2" }).waitFor();

  // Action: friend A asks to start it, from their own browser.
  const res = await postFromPage(a.jp, "/api/group", { op: "start", id });

  // Ending state: refused, no Start on their screen, still waiting with the same two seated.
  assert.deepEqual(res, { status: 403, json: { error: "Only the host can start the draft." } });
  await a.jp.page.getByRole("heading", { level: 1, name: "2 of 4 GMs in" }).waitFor();
  assert.equal(await a.jp.page.getByRole("button", { name: /^Start/ }).count(), 0);
  assert.equal(await groupStatus(id), "waiting");
  assert.deepEqual((await groupMembers(id)).map((m) => m.user_id).sort(), [a.id, b.id].sort());
  assertNoPageErrors(a.jp, "non-host start");
  for (const p of [host.jp, a.jp, b.jp]) await p.context.close();
});

/** Starting state: a 2-GM lobby filled by a friend and a CPU (the host doesn't take a seat, so it waits to be started). */
async function fullLobby() {
  const host = await sealedListHost();
  const a = await newGm(browser());
  const id = await createFriendGroup(host, 2, "Sealed List", POOL);
  await takeSeat(a, id);
  await host.jp.page.getByRole("heading", { level: 1, name: "1 of 2 GMs in" }).waitFor();
  await addCpu(host.jp, 1, 2);
  const before = (await groupMembers(id)).map((m) => m.user_id).sort();
  assert.equal(before.length, 2);
  return { host, a, id, before };
}

test("a full group refuses a signed-in player who tries to take a seat: they're told it's full and aren't added", async () => {
  const { host, a, id, before } = await fullLobby();
  const late = await newGm(browser());
  await late.jp.page.goto(appUrl(`/group/${id}`));
  await late.jp.page.getByRole("heading", { level: 1, name: "2 of 2 GMs in" }).waitFor();

  // Action: they click Take a seat.
  await late.jp.page.getByRole("button", { name: "Take a seat" }).click();

  // Ending state: the full message, still no seat, nobody added.
  await late.jp.page.getByText("This match is full.", { exact: true }).waitFor();
  assert.equal(await late.jp.page.getByRole("button", { name: "Leave" }).count(), 0);
  assert.deepEqual((await groupMembers(id)).map((m) => m.user_id).sort(), before);
  assertNoPageErrors(late.jp, "full group");
  for (const p of [host.jp, a.jp, late.jp]) await p.context.close();
});

test("a full group refuses a guest who joins by name: they're told it's full and stay on the join form", async () => {
  const { host, a, id, before } = await fullLobby();
  const visitor = await visitorPage(browser());
  await visitor.page.goto(appUrl(`/group/${id}`));

  // Action: they enter a name and join as a guest.
  await visitor.page.getByRole("textbox", { name: "Your name" }).fill("Late Guest");
  await visitor.page.getByRole("button", { name: "Join as Guest" }).click();

  // Ending state: the full message on the form, nobody added.
  await visitor.page.getByText("This match is full.", { exact: true }).waitFor();
  await visitor.page.getByRole("textbox", { name: "Your name" }).waitFor();
  assert.deepEqual((await groupMembers(id)).map((m) => m.user_id).sort(), before);
  assertNoPageErrors(visitor, "full group, guest");
  for (const p of [host.jp, a.jp, visitor]) await p.context.close();
});

test("a guest name of one letter is refused on the join form and nobody is added", async () => {
  const host = await sealedListHost();
  const id = await createFriendGroup(host, 4, "Sealed List", POOL);
  const visitor = await visitorPage(browser());
  await visitor.page.goto(appUrl(`/group/${id}`));

  // Action: a one-letter name, sent with Enter (the button stays disabled for it).
  const name = visitor.page.getByRole("textbox", { name: "Your name" });
  await name.fill("Z");
  assert.equal(await visitor.page.getByRole("button", { name: "Join as Guest" }).isDisabled(), true);
  await name.press("Enter");

  // Ending state: the message, still on the form, no member.
  await visitor.page.getByText("Name must be at least 2 characters.", { exact: true }).waitFor();
  assert.deepEqual(await groupMembers(id), []);
  assertNoPageErrors(visitor, "one-letter guest name");
  await host.jp.context.close();
  await visitor.context.close();
});

test("a friend who opens a broken group link (cut short) is told the match isn't found, and the lobby is untouched", async () => {
  const host = await sealedListHost();
  const a = await newGm(browser());
  const id = await createFriendGroup(host, 4, "Sealed List", POOL);

  // Action: the link missing its last character.
  await a.jp.page.goto(appUrl(`/group/${id.slice(0, -1)}`));

  // Ending state: not found, no seat offered, the real group still waiting and empty.
  await a.jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
  assert.equal(await a.jp.page.getByRole("button", { name: "Take a seat" }).count(), 0);
  assert.equal(await groupStatus(id), "waiting");
  assert.deepEqual(await groupMembers(id), []);
  assertNoPageErrors(a.jp, "broken group link");
  await host.jp.context.close();
  await a.jp.context.close();
});

test(
  "a broken group link says the match isn't found without the database's error",
  { todo: "violations.md: a malformed /match or /group link shows the database's error" },
  async () => {
    const host = await sealedListHost();
    const a = await newGm(browser());
    const id = await createFriendGroup(host, 4, "Sealed List", POOL);
    try {
      // Action: the link missing its last character.
      await a.jp.page.goto(appUrl(`/group/${id.slice(0, -1)}`));

      // Ending state: not found, and nothing from the database on the page.
      await a.jp.page.getByRole("heading", { level: 1, name: "Match not found" }).waitFor();
      assert.doesNotMatch(await a.jp.page.locator("main").innerText(), /invalid input syntax|uuid/i);
    } finally {
      await host.jp.context.close();
      await a.jp.context.close();
    }
  },
);
