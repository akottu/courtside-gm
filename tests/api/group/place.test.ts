/**
 * Action: a GM in a round-by-round draft puts a player they won into a roster
 * slot (POST /api/group, { op: "place", id, slot }). Nobody else waits on it.
 * Runs against the local Supabase stack: real sign-in, real database, the real
 * route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { groupPlacementOptions, placeGroupPick, type GroupState } from "@/domain/pvp/groupDraft";
import { ROSTER_SIZE } from "@/domain/types";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  groupRow,
  groupWith,
  guestJoins,
  guestPost,
  membersOf,
  playerSeat,
  startedWith,
  withCompetingWrite,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const place = (id: unknown, slot: unknown, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "place", id, slot }, player));

/** `state` with a player from the end of the pool won by `seat` for $3 and still to be slotted. */
function withPending(state: GroupState, seat: number, fromEnd = 1): GroupState {
  const next = structuredClone(state);
  next.seats[seat].pending = [{ player: next.pool.at(-fromEnd)!, paid: 3, userBid: 3, cpuBid: 0 }];
  return next;
}

/**
 * Starting state: a round-by-round draft between the host (seat 0) and another
 * GM (seat 1); the host has a won player to slot, and the CPU had been covering
 * for them (one miss).
 */
async function pendingGroup() {
  const other = await playerSeat("Second");
  const group = await groupWith({ others: [other], status: "active", format: "rounds" });
  const state = withPending(group.state!, 0);
  await admin.from("group_matches").update({ state }).eq("id", group.id);
  await admin
    .from("group_members")
    .update({ cpu: true, misses: 1 })
    .eq("match_id", group.id)
    .eq("user_id", group.host.id);
  return { ...group, other, state, slot: groupPlacementOptions(state, 0)[0] };
}

describe("place", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a GM slots the player they won: it's in that slot, nothing is left to place, and they're back in charge", async () => {
    const group = await pendingGroup();
    const res = await place(group.id, group.slot, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const row = await groupRow(group.id);
    assert.deepEqual(row.state, placeGroupPick(group.state, 0, group.slot));
    assert.equal(row.state!.seats[0].roster[group.slot]!.player.id, group.state.pool.at(-1)!.id);
    assert.deepEqual(row.state!.seats[0].pending, []);
    assert.equal(row.version, 1);
    const host = (await membersOf(group.id)).find((m) => m.user_id === group.host.id)!;
    assert.deepEqual([host.cpu, host.misses], [false, 0]);
  });

  test("a guest in the draft slots their player with their guest token", async () => {
    const group = await groupWith({ format: "rounds", size: 2 });
    const guest = await guestJoins(group.id, "Visitor");
    const started = await startedWith(
      group,
      [
        { id: group.host.id, name: "Host GM" },
        { id: guest.guestId, name: "Visitor" },
      ],
      "rounds",
    );
    const state = withPending(started, 1);
    await admin.from("group_matches").update({ state }).eq("id", group.id);
    const slot = groupPlacementOptions(state, 1)[0];
    assert.equal((await POST(guestPost({ op: "place", id: group.id, slot }, guest))).status, 200);
    assert.deepEqual((await groupRow(group.id)).state, placeGroupPick(state, 1, slot));
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a GM with nobody to place is refused (400) and the draft is unchanged", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active", format: "rounds" });
    assert.deepEqual(await errorOf(await place(group.id, 0, group.host)), {
      status: 400,
      error: "You have no one to place.",
    });
    const row = await groupRow(group.id);
    assert.deepEqual([row.version, row.state], [0, group.state]);
  });

  test("a player who isn't in the group can't place anyone (403)", async () => {
    const group = await pendingGroup();
    assert.deepEqual(await errorOf(await place(group.id, group.slot, await newSignedInPlayer())), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.deepEqual((await groupRow(group.id)).state, group.state);
  });

  test("another GM can't place the host's player (400): they have no one of their own to place", async () => {
    const group = await pendingGroup();
    assert.equal((await errorOf(await place(group.id, group.slot, group.other.player))).status, 400);
    assert.deepEqual((await groupRow(group.id)).state, group.state);
  });

  test("nothing can be placed in a sealed draft, or in a draft that isn't running (400)", async () => {
    const group = await pendingGroup();
    for (const patch of [{ format: "sealed" }, { status: "done" }, { status: "waiting" }]) {
      await admin
        .from("group_matches")
        .update({ format: "rounds", status: "active", ...patch })
        .eq("id", group.id);
      assert.deepEqual(
        await errorOf(await place(group.id, group.slot, group.host)),
        { status: 400, error: "Nothing to place right now." },
        JSON.stringify(patch),
      );
    }
    assert.deepEqual((await groupRow(group.id)).state, group.state);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a slot that isn't open for that player, or isn't a slot at all, is refused (400) and nothing moves", async () => {
    const group = await pendingGroup();
    const closed = Array.from({ length: ROSTER_SIZE }, (_, i) => i).filter(
      (s) => !groupPlacementOptions(group.state, 0).includes(s),
    );
    for (const slot of [...closed, -1, ROSTER_SIZE, 1.5, "first", undefined]) {
      assert.equal((await errorOf(await place(group.id, slot, group.host))).status, 400, JSON.stringify(slot));
    }
    const row = await groupRow(group.id);
    assert.deepEqual([row.version, row.state], [0, group.state]);
  });

  test(
    "a place with no slot (null or empty) is refused (400), even when slot 0 is open",
    { todo: 'violations.md: a group place with no slot (null or "") puts the player in slot 0' },
    async () => {
      const group = await groupWith({ others: [await playerSeat()], status: "active", format: "rounds" });
      // A won player who may go in slot 0.
      const fromEnd = group.state!.pool.findIndex((_, i) =>
        groupPlacementOptions(withPending(group.state!, 0, i + 1), 0).includes(0),
      );
      const state = withPending(group.state!, 0, fromEnd + 1);
      await admin.from("group_matches").update({ state }).eq("id", group.id);
      for (const slot of [null, ""]) {
        assert.equal((await errorOf(await place(group.id, slot, group.host))).status, 400, JSON.stringify(slot));
      }
      assert.deepEqual((await groupRow(group.id)).state, state);
    },
  );

  test("a group id that isn't text up to 64 characters is refused (400), and an unknown group is not found (404)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(await errorOf(await place(id, 0, player)), { status: 400, error: "Bad match id." }, String(id));
    }
    assert.equal((await errorOf(await place(randomUUID(), 0, player))).status, 404);
  });
});

// ── Race (run alone: it wraps fetch) ─────────────────────────────────────────

test("when the draft moves on just as a GM slots their player, the slot is made on the new draft: both changes stand", async () => {
  const group = await pendingGroup();
  // The other GM's own move lands first: they win a player too, and the version moves on.
  const moved = withPending(group.state, 1, 2);
  const res = await withCompetingWrite(
    { method: "PATCH", table: "group_matches", groupId: group.id },
    async () => {
      const other = await admin.from("group_matches").update({ state: moved, version: 1 }).eq("id", group.id);
      assert.equal(other.error, null);
    },
    () => place(group.id, group.slot, group.host),
  );
  assert.equal(res.status, 200);
  const row = await groupRow(group.id);
  assert.equal(row.version, 2);
  assert.deepEqual(row.state, placeGroupPick(moved, 0, group.slot), "the host's slot on top of the other GM's win");
});
