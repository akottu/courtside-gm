/**
 * Action: a guest in a group, or its seatless host, reads the group and its
 * members (POST /api/group/state, { matchId }), with their own sealed list if
 * they sent one. Guests send their guest id and token; the host signs in.
 * Runs against the local Supabase stack: real sign-in, real database, the
 * real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import type { GroupLine, GroupState } from "@/domain/pvp/groupDraft";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupWith, guestJoins, membersOf, playerSeat, startedWith, type TestGuest } from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: NextRequest) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/state/route"));
});

const asHost = (body: unknown, player: TestPlayer | null) =>
  POST(post("/api/group/state", body, player) as NextRequest);

const asGuest = (body: unknown, guest: TestGuest) =>
  POST(
    new Request("http://localhost/api/group/state", {
      method: "POST",
      headers: { "content-type": "application/json", "x-guest-id": guest.guestId, "x-guest-token": guest.guestToken },
      body: JSON.stringify(body),
    }) as NextRequest,
  );

const passAll = (state: GroupState): GroupLine[] =>
  state.pool.map((p) => ({ player_id: p.id, passed: true, amount: 0 }));

interface StateJson {
  match: Record<string, unknown>;
  members: { user_id: string }[];
  myList: GroupLine[] | null;
  rejoinCode?: string;
}

/**
 * Starting state: a sealed draft between the host and a guest who joined
 * through the guest route; both have sent their lists.
 */
async function guestDraft() {
  const group = await groupWith({ size: 2 });
  const guest = await guestJoins(group.id, "Visitor");
  const state = await startedWith(
    group,
    [
      { id: group.host.id, name: "Host GM" },
      { id: guest.guestId, name: "Visitor" },
    ],
    "sealed",
  );
  const guestList = passAll(state);
  const hostList = state.pool.map((p, i) => ({ player_id: p.id, passed: i > 0, amount: i === 0 ? 9 : 0 }));
  await admin.from("group_lists").insert([
    { match_id: group.id, user_id: guest.guestId, list: guestList },
    { match_id: group.id, user_id: group.host.id, list: hostList },
  ]);
  return { ...group, guest, state, guestList };
}

describe("group state", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a guest reads the group, its members in join order, their own list only, and their rejoin code", async () => {
    const group = await guestDraft();
    const res = await asGuest({ matchId: group.id }, group.guest);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    const json = (await res.json()) as StateJson;
    assert.equal(json.match.id, group.id);
    assert.deepEqual(json.match.state, group.state);
    assert.deepEqual(
      json.members.map((m) => m.user_id),
      (await membersOf(group.id)).map((m) => m.user_id),
    );
    assert.deepEqual(json.myList, group.guestList, "the guest's own list, not the host's");
    assert.match(json.rejoinCode!, /^[A-HJ-NP-Z2-9]{6}$/);
  });

  test("a guest who hasn't sent a list reads no list", async () => {
    const group = await groupWith({ size: 4 });
    const guest = await guestJoins(group.id);
    const json = (await (await asGuest({ matchId: group.id }, guest)).json()) as StateJson;
    assert.equal(json.myList, null);
    assert.equal(json.members.length, 2);
  });

  test("a seatless host reads an active draft (which they can't read directly) and no one's list", async () => {
    const ann = await playerSeat("Ann");
    const ben = await playerSeat("Ben");
    const group = await groupWith({ hostPlays: false, others: [ann, ben], status: "active" });
    await admin.from("group_lists").insert({ match_id: group.id, user_id: ann.id, list: passAll(group.state!) });
    const res = await asHost({ matchId: group.id }, group.host);
    assert.equal(res.status, 200);
    const json = (await res.json()) as StateJson;
    assert.deepEqual([json.match.id, json.match.status], [group.id, "active"]);
    assert.deepEqual(
      json.members.map((m) => m.user_id),
      [ann.id, ben.id],
    );
    assert.equal(json.myList, null);
    assert.equal("rejoinCode" in json, false);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a signed-in player who isn't the host can't read the group here (403), even a member", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], status: "active" });
    for (const player of [other.player, await newSignedInPlayer()]) {
      assert.deepEqual(await errorOf(await asHost({ matchId: group.id }, player)), {
        status: 403,
        error: "Only the host can view this draft.",
      });
    }
  });

  test("a guest can't read a group their token isn't for (403)", async () => {
    const theirs = await groupWith({ size: 4 });
    const guest = await guestJoins(theirs.id);
    const other = await groupWith({ others: [await playerSeat()], status: "active" });
    assert.deepEqual(await errorOf(await asGuest({ matchId: other.id }, guest)), {
      status: 403,
      error: "Invalid guest session.",
    });
  });

  test("a guest with the wrong token is refused (403)", async () => {
    const group = await groupWith({ size: 4 });
    const guest = await guestJoins(group.id);
    const res = await asGuest({ matchId: group.id }, { ...guest, guestToken: randomUUID() });
    assert.equal((await errorOf(res)).status, 403);
  });

  test("with neither a guest token nor a sign-in, or an expired sign-in, it's refused (401)", async () => {
    const group = await groupWith({ size: 4 });
    assert.equal((await errorOf(await asHost({ matchId: group.id }, null))).status, 401);
    const expired = { id: group.host.id, token: "not-a-real-token" };
    assert.equal((await errorOf(await asHost({ matchId: group.id }, expired))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing group id is refused (400)", async () => {
    const group = await groupWith({ size: 4 });
    for (const body of [{}, { matchId: "" }, null, "not json {"]) {
      assert.deepEqual(
        await errorOf(await asHost(body, group.host)),
        { status: 400, error: "Missing match id." },
        JSON.stringify(body),
      );
    }
  });

  test("a group that doesn't exist is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const matchId of [randomUUID(), "not-a-group-id"]) {
      assert.deepEqual(
        await errorOf(await asHost({ matchId }, player)),
        { status: 404, error: "Match not found." },
        matchId,
      );
    }
  });
});
