/**
 * Action: the host of a waiting group, or a GM seated in it, invites players
 * by id (POST /api/group, { op: "invite", id, userIds }): each new invitee goes
 * on the game's `invited` list and gets a notification to accept or decline.
 * Runs against the local Supabase stack: real sign-in, real database, the
 * real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupWith, guestJoins, guestPost, playerSeat } from "../../helpers/groupApi";
import { notificationsOf, watchRequests } from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const invite = (id: unknown, userIds: unknown, player: TestPlayer) =>
  POST(post("/api/group", { op: "invite", id, userIds }, player));

const invitedOf = async (id: string) => (await groupRow(id)).invited;

describe("invite", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host invites two players: both on the list under their names, both notified to the lobby", async () => {
    const group = await groupWith({ size: 4, mode: "sealed-list" });
    const a = await newSignedInPlayer("Ann");
    const b = await newSignedInPlayer("Bo");
    const res = await invite(group.id, [a.id, b.id], group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { invited: [a.id, b.id] });
    assert.deepEqual(await invitedOf(group.id), [
      { id: a.id, name: "Ann" },
      { id: b.id, name: "Bo" },
    ]);
    for (const p of [a, b]) {
      const sent = await notificationsOf(p.id);
      assert.equal(sent.length, 1);
      assert.deepEqual([sent[0].type, sent[0].link], ["group_invite", `/group/${group.id}`]);
      // The host as GMs see them ("Host G."), then what it's for.
      assert.match(sent[0].title, /^Host G\S* invited you to Sealed List$/);
    }
  });

  test("a GM seated in the lobby can invite too", async () => {
    const seated = await playerSeat("Seated");
    const group = await groupWith({ size: 4, others: [seated], mode: "sealed-list" });
    const friend = await newSignedInPlayer("Pal");
    assert.equal((await invite(group.id, [friend.id], seated.player)).status, 200);
    assert.deepEqual(await invitedOf(group.id), [{ id: friend.id, name: "Pal" }]);
  });

  test("inviting someone already waiting, already seated, or yourself asks nobody new", async () => {
    const seated = await playerSeat("Seated");
    const group = await groupWith({ size: 4, others: [seated], mode: "sealed-list" });
    const a = await newSignedInPlayer("Ann");
    await invite(group.id, [a.id], group.host);
    const res = await invite(group.id, [a.id, seated.id, group.host.id], group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { invited: [] });
    assert.deepEqual(await invitedOf(group.id), [{ id: a.id, name: "Ann" }]);
    assert.equal((await notificationsOf(seated.id)).length, 0);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("someone not in the game can't invite (403): nothing written, nobody told", async () => {
    const group = await groupWith({ size: 4, mode: "sealed-list" });
    const stranger = await newSignedInPlayer();
    const target = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await invite(group.id, [target.id], stranger)), {
      status: 403,
      error: "You're not in this game.",
    });
    assert.deepEqual(await invitedOf(group.id), []);
    assert.deepEqual(await notificationsOf(target.id), []);
  });

  test("a game that's started takes no invites (400)", async () => {
    const other = await playerSeat();
    const group = await groupWith({ size: 2, others: [other], status: "active", mode: "sealed-list" });
    const target = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await invite(group.id, [target.id], group.host)), {
      status: 400,
      error: "This game has already started.",
    });
    assert.deepEqual(await notificationsOf(target.id), []);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("no one to invite, ids that aren't players' ids, or a player who doesn't exist are refused", async () => {
    const group = await groupWith({ size: 4, mode: "sealed-list" });
    assert.deepEqual(await errorOf(await invite(group.id, ["nope", 7], group.host)), {
      status: 400,
      error: "Pick who to invite.",
    });
    assert.deepEqual(await errorOf(await invite(group.id, [randomUUID()], group.host)), {
      status: 404,
      error: "Player not found.",
    });
    const empty = await invite(group.id, [], group.host);
    assert.deepEqual([empty.status, await empty.json()], [200, { invited: [] }]);
    assert.deepEqual(await invitedOf(group.id), []);
  });

  test("a bad game id is refused (400) and a guest can't invite (403)", async () => {
    const target = await newSignedInPlayer();
    const host = await newSignedInPlayer();
    assert.equal((await errorOf(await invite("not-a-uuid", [target.id], host))).status, 400);
    const group = await groupWith({ size: 4, mode: "sealed-list" });
    const guest = await guestJoins(group.id);
    assert.deepEqual(
      await errorOf(await POST(guestPost({ op: "invite", id: group.id, userIds: [target.id] }, guest))),
      {
        status: 403,
        error: "Guests can't do that. Sign in to create or manage games.",
      },
    );
    assert.deepEqual(await invitedOf(group.id), []);
  });
});
