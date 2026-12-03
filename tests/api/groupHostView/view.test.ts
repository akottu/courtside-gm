/**
 * Action: the host of a sealed group who runs it without a seat looks at
 * every sealed bid sent so far, the commissioner view (POST
 * /api/group/host-view, { matchId }). A host who plays never sees them. Runs
 * against the local Supabase stack: real sign-in, real database, the real
 * route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import type { GroupLine, GroupState } from "@/domain/pvp/groupDraft";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupWith, playerSeat } from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: NextRequest) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/host-view/route"));
});

const hostView = (body: unknown, player: TestPlayer | null) =>
  POST(post("/api/group/host-view", body, player) as NextRequest);

/** A list in pool order: the given amounts on the first players, a pass on everyone else. */
const listFor = (state: GroupState, amounts: number[]): GroupLine[] =>
  state.pool.map((p, i) =>
    i < amounts.length
      ? { player_id: p.id, passed: false, amount: amounts[i] }
      : { player_id: p.id, passed: true, amount: 0 },
  );

/** Starting state: an active sealed group run by a seatless host, between Ann (seat 0) and Ben (seat 1). */
async function commissionerGroup() {
  const ann = await playerSeat("Ann");
  const ben = await playerSeat("Ben");
  const group = await groupWith({ hostPlays: false, others: [ann, ben], status: "active", format: "sealed" });
  return { ...group, ann, ben, state: group.state! };
}

async function sends(groupId: string, userId: string, list: GroupLine[]) {
  const res = await admin.from("group_lists").insert({ match_id: groupId, user_id: userId, list });
  assert.equal(res.error, null);
}

describe("host view", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a seatless host sees every bid sent, by player, highest first, with passes left out", async () => {
    const group = await commissionerGroup();
    await sends(group.id, group.ann.id, listFor(group.state, [5, 2]));
    await sends(group.id, group.ben.id, listFor(group.state, [9]));
    const res = await hostView({ matchId: group.id }, group.host);
    assert.equal(res.status, 200);
    const [first, second] = group.state.pool;
    assert.deepEqual(await res.json(), {
      pool: JSON.parse(JSON.stringify(group.state.pool)),
      bids: {
        [first.id]: [
          { name: "Ben", amount: 9 },
          { name: "Ann", amount: 5 },
        ],
        [second.id]: [{ name: "Ann", amount: 2 }],
      },
      submittedCount: 2,
      totalMembers: 2,
    });
  });

  test("before any list is in, the host sees the pool and no bids", async () => {
    const group = await commissionerGroup();
    const json = (await (await hostView({ matchId: group.id }, group.host)).json()) as Record<string, unknown>;
    assert.deepEqual([json.bids, json.submittedCount, json.totalMembers], [{}, 0, 2]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a GM in the group who isn't the host can't see the bids (403)", async () => {
    const group = await commissionerGroup();
    await sends(group.id, group.ben.id, listFor(group.state, [9]));
    assert.deepEqual(await errorOf(await hostView({ matchId: group.id }, group.ann.player)), {
      status: 403,
      error: "Only the host can view bids.",
    });
  });

  test("a host who plays in the group can't see the others' bids (403)", async () => {
    const other = await playerSeat("Other");
    const group = await groupWith({ others: [other], status: "active", format: "sealed" });
    await sends(group.id, other.id, listFor(group.state!, [9]));
    assert.deepEqual(await errorOf(await hostView({ matchId: group.id }, group.host)), {
      status: 403,
      error: "Bids stay hidden while you're playing.",
    });
  });

  test("there are no bids to see before the draft starts or after it's played (400)", async () => {
    const group = await commissionerGroup();
    for (const status of ["waiting", "done"]) {
      await admin.from("group_matches").update({ status }).eq("id", group.id);
      assert.deepEqual(
        await errorOf(await hostView({ matchId: group.id }, group.host)),
        { status: 400, error: "Match is not active." },
        status,
      );
    }
  });

  test("a signed-out visitor, or one with a token that isn't a session, is refused (401)", async () => {
    const group = await commissionerGroup();
    assert.equal((await errorOf(await hostView({ matchId: group.id }, null))).status, 401);
    const fake = { id: group.host.id, token: "not-a-real-token" };
    assert.equal((await errorOf(await hostView({ matchId: group.id }, fake))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing group id is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const body of [{}, { matchId: "" }, null, "not json {"]) {
      assert.deepEqual(
        await errorOf(await hostView(body, player)),
        { status: 400, error: "Missing match id." },
        JSON.stringify(body),
      );
    }
  });

  test("a group that doesn't exist is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const matchId of [randomUUID(), "not-a-group-id"]) {
      assert.deepEqual(
        await errorOf(await hostView({ matchId }, player)),
        { status: 404, error: "Match not found." },
        matchId,
      );
    }
  });
});
