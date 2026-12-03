/**
 * Action: a signed-in player invites another player to a match or group draft
 * they're in (POST /api/notifications, { op: "invite", targetId, path }). The
 * invitee gets one unread `match_invite` notification whose wording and link
 * the server writes; nothing from the browser but the target and the game.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  errorOf,
  localProfileNamed,
  newSignedInPlayer,
  post,
  useLocalStack,
  type TestPlayer,
} from "../../helpers/localSupabase";
import { groupWith, matchWith, notificationsOf, setDisplayName } from "../../helpers/guardsApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/notifications/route"));
});

const invite = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(post("/api/notifications", { op: "invite", ...body }, player));

/** Ending state: the invitee's notifications, as the bell shows them. */
const inbox = async (userId: string) =>
  (await notificationsOf(userId)).map(({ type, title, body, link, read }) => ({ type, title, body, link, read }));

const invitation = (from: string, link: string) => [
  { type: "match_invite", title: `${from} invited you to a draft`, body: "Tap to join the game", link, read: false },
];

/** Starting state: a signed-in sender called `name` hosting a match, and an invitee who isn't in it. */
async function hostAndInvitee(name = "Hoops Host") {
  const [sender, inviteeId] = await Promise.all([newSignedInPlayer(), localProfileNamed("Invitee")]);
  const [matchId] = await Promise.all([matchWith(sender.id), setDisplayName(sender.id, name)]);
  return { sender, matchId, inviteeId };
}

// Every test owns its players and games, so they run at once (the time is the sign-in service hashing passwords).
describe("invite", { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a match's host invites a player: they get one unread invite to that match, in the host's name", async () => {
    const { sender, matchId, inviteeId } = await hostAndInvitee();
    const res = await invite({ targetId: inviteeId, path: `/match/${matchId}` }, sender);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await inbox(inviteeId), invitation("Hoops Host", `/match/${matchId}`));
    assert.deepEqual(await inbox(sender.id), [], "the sender gets nothing");
  });

  test("a match's guest can invite too", async () => {
    const [host, guest, inviteeId] = await Promise.all([
      localProfileNamed("Host"),
      newSignedInPlayer(),
      localProfileNamed("Invitee"),
    ]);
    const [matchId] = await Promise.all([matchWith(host, guest.id), setDisplayName(guest.id, "The Guest")]);
    assert.equal((await invite({ targetId: inviteeId, path: `/match/${matchId}` }, guest)).status, 200);
    assert.deepEqual(await inbox(inviteeId), invitation("The Guest", `/match/${matchId}`));
  });

  test("a group draft's host invites a player to the group's page", async () => {
    const [sender, inviteeId] = await Promise.all([newSignedInPlayer(), localProfileNamed("Invitee")]);
    const [groupId] = await Promise.all([groupWith(sender.id), setDisplayName(sender.id, "Group Host")]);
    assert.equal((await invite({ targetId: inviteeId, path: `/group/${groupId}` }, sender)).status, 200);
    assert.deepEqual(await inbox(inviteeId), invitation("Group Host", `/group/${groupId}`));
  });

  test("a seated member of a group draft (not the host) can invite", async () => {
    const [host, member, inviteeId] = await Promise.all([
      localProfileNamed("Host"),
      newSignedInPlayer(),
      localProfileNamed("Invitee"),
    ]);
    const [groupId] = await Promise.all([groupWith(host, [host, member.id]), setDisplayName(member.id, "Seat Two")]);
    assert.equal((await invite({ targetId: inviteeId, path: `/group/${groupId}` }, member)).status, 200);
    assert.deepEqual(await inbox(inviteeId), invitation("Seat Two", `/group/${groupId}`));
  });

  test("a query or #fragment on the path is dropped from the link", async () => {
    const { sender, matchId, inviteeId } = await hostAndInvitee();
    await invite({ targetId: inviteeId, path: `/match/${matchId}?ref=https://evil.example#x` }, sender);
    assert.deepEqual(await inbox(inviteeId), invitation("Hoops Host", `/match/${matchId}`));
  });

  test("a sender's name longer than 40 characters is cut to 40", async () => {
    const { sender, matchId, inviteeId } = await hostAndInvitee("L".repeat(60));
    await invite({ targetId: inviteeId, path: `/match/${matchId}` }, sender);
    assert.deepEqual(await inbox(inviteeId), invitation("L".repeat(40), `/match/${matchId}`));
  });

  test("a sender with an empty name is called 'Someone'", async () => {
    const { sender, matchId, inviteeId } = await hostAndInvitee("");
    await invite({ targetId: inviteeId, path: `/match/${matchId}` }, sender);
    assert.deepEqual(await inbox(inviteeId), invitation("Someone", `/match/${matchId}`));
  });

  // ── Sad path ──────────────────────────────────────────────────────────────────

  test("a player can't invite themselves (400), and gets no notification", async () => {
    const { sender, matchId } = await hostAndInvitee();
    assert.equal((await errorOf(await invite({ targetId: sender.id, path: `/match/${matchId}` }, sender))).status, 400);
    assert.deepEqual(await inbox(sender.id), []);
  });

  test("a player can't invite to a match they're not in (403): the invitee gets nothing", async () => {
    const [sender, host, guest, inviteeId] = await Promise.all([
      newSignedInPlayer(),
      localProfileNamed("Host"),
      localProfileNamed("Guest"),
      localProfileNamed("Invitee"),
    ]);
    const matchId = await matchWith(host, guest);
    assert.equal((await errorOf(await invite({ targetId: inviteeId, path: `/match/${matchId}` }, sender))).status, 403);
    assert.deepEqual(await inbox(inviteeId), []);
  });

  test("a player can't invite to a match that doesn't exist (403): the invitee gets nothing", async () => {
    const [sender, inviteeId] = await Promise.all([newSignedInPlayer(), localProfileNamed("Invitee")]);
    const res = await invite({ targetId: inviteeId, path: `/match/${randomUUID()}` }, sender);
    assert.equal((await errorOf(res)).status, 403);
    assert.deepEqual(await inbox(inviteeId), []);
  });

  test("a player can't invite to a group draft they're not in (403): the invitee gets nothing", async () => {
    const [sender, host, inviteeId] = await Promise.all([
      newSignedInPlayer(),
      localProfileNamed("Host"),
      localProfileNamed("Invitee"),
    ]);
    const groupId = await groupWith(host, [host]);
    assert.equal((await errorOf(await invite({ targetId: inviteeId, path: `/group/${groupId}` }, sender))).status, 403);
    assert.deepEqual(await inbox(inviteeId), []);
  });

  test("an invite to a group draft that doesn't exist is a 404: the invitee gets nothing", async () => {
    const [sender, inviteeId] = await Promise.all([newSignedInPlayer(), localProfileNamed("Invitee")]);
    const res = await invite({ targetId: inviteeId, path: `/group/${randomUUID()}` }, sender);
    assert.equal((await errorOf(res)).status, 404);
    assert.deepEqual(await inbox(inviteeId), []);
  });

  test("an invite to a player who doesn't exist is a 404 and writes nothing", async () => {
    const { sender, matchId } = await hostAndInvitee();
    const nobody = randomUUID();
    assert.equal((await errorOf(await invite({ targetId: nobody, path: `/match/${matchId}` }, sender))).status, 404);
    assert.deepEqual(await inbox(nobody), []);
  });

  test("a signed-out visitor can't invite (401): the invitee gets nothing", async () => {
    const { matchId, inviteeId } = await hostAndInvitee();
    assert.equal((await errorOf(await invite({ targetId: inviteeId, path: `/match/${matchId}` }, null))).status, 401);
    assert.deepEqual(await inbox(inviteeId), []);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("an invite can only link to a match or group page on this site (400 otherwise): nothing is sent", async () => {
    const { sender, matchId, inviteeId } = await hostAndInvitee();
    for (const path of [
      `https://evil.example/match/${matchId}`,
      `//evil.example/match/${matchId}`,
      "/match/not-a-uuid",
      `/profile/${matchId}`,
      `/match/${matchId}/../../admin`,
      `/match/${matchId}/extra`,
      42,
      null,
      undefined,
    ]) {
      const res = await invite({ targetId: inviteeId, path }, sender);
      assert.equal((await errorOf(res)).status, 400, String(path));
    }
    assert.deepEqual(await inbox(inviteeId), []);
  });

  test("a target that isn't a player id (an object, a number, missing) is refused (400): nothing is sent", async () => {
    const { sender, matchId, inviteeId } = await hostAndInvitee();
    for (const targetId of [{ id: inviteeId }, [inviteeId], 5, undefined]) {
      const res = await invite({ targetId, path: `/match/${matchId}` }, sender);
      assert.equal((await errorOf(res)).status, 400, JSON.stringify(targetId));
    }
    assert.deepEqual(await inbox(inviteeId), []);
  });

  test("a title, body, link or type sent by the browser is ignored: the server writes the invite", async () => {
    const { sender, matchId, inviteeId } = await hostAndInvitee();
    const res = await invite(
      {
        targetId: inviteeId,
        path: `/match/${matchId}`,
        title: "You won 1,000,000 coins",
        body: "Click here",
        link: "https://evil.example",
        type: "coins",
      },
      sender,
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await inbox(inviteeId), invitation("Hoops Host", `/match/${matchId}`));
  });
});
