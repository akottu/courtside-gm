/**
 * Action: a signed-in player takes a seat in a waiting group (POST /api/group,
 * { op: "join", id }). The seat that fills the group starts its draft (unless
 * the host runs it without a seat). Runs against the local Supabase stack:
 * real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  cpuSeat,
  draftFor,
  groupRow,
  groupWith,
  membersOf,
  playerSeat,
  withCompetingWrite,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const join = (id: unknown, player: TestPlayer | null) => POST(post("/api/group", { op: "join", id }, player));

const memberIds = async (id: string) => (await membersOf(id)).map((m) => m.user_id);

describe("join", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player joins a waiting group with room: seated last under their name, version moves on, still waiting", async () => {
    const group = await groupWith({ size: 4 });
    const joiner = await newSignedInPlayer("Joiner");
    const res = await join(group.id, joiner);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: group.id });
    const members = await membersOf(group.id);
    assert.deepEqual(
      members.map((m) => [m.user_id, m.name, m.cpu]),
      [
        [group.host.id, "Host GM", false],
        [joiner.id, "Joiner", false],
      ],
    );
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version, row.state], ["waiting", 1, null]);
  });

  test("someone invited who takes a seat is off the invite list; the others still wait", async () => {
    const group = await groupWith({ size: 4 });
    const joiner = await newSignedInPlayer("Invited");
    const other = { id: randomUUID(), name: "Other" };
    await admin
      .from("group_matches")
      .update({ invited: [{ id: joiner.id, name: "Invited" }, other] })
      .eq("id", group.id);
    assert.equal((await join(group.id, joiner)).status, 200);
    assert.deepEqual((await groupRow(group.id)).invited, [other]);
    assert.deepEqual(await memberIds(group.id), [group.host.id, joiner.id]);
  });

  // Only the host needs the mode unlocked (docs/standards/violations.md, "Only the host needs the unlocks").
  for (const mode of ["sealed-list", "gauntlet"] as const) {
    test(`a player who hasn't opened ${mode === "gauntlet" ? "The Cut" : "Sealed List"} can still join a group of it`, async () => {
      const group = await groupWith({ size: 4, mode, format: mode === "gauntlet" ? "rounds" : "sealed" });
      const joiner = await newSignedInPlayer();
      const res = await join(group.id, joiner);
      assert.equal(res.status, 200);
      assert.deepEqual(await memberIds(group.id), [group.host.id, joiner.id]);
    });
  }

  test("the player who takes the last seat starts the draft, everyone seated in join order", async () => {
    const cpu = cpuSeat();
    const group = await groupWith({ others: [cpu], size: 3 });
    const joiner = await newSignedInPlayer("Latecomer");
    assert.equal((await join(group.id, joiner)).status, 200);
    const row = await groupRow(group.id);
    assert.equal(row.status, "active");
    assert.deepEqual(
      row.state,
      draftFor(group.seed, [...group.seats, { id: joiner.id, name: "Latecomer" }], "sealed"),
      "the draft drawn from the group's seed, with the joiner in the last seat",
    );
    assert.ok(row.list_deadline, "the list clock is running");
  });

  test("filling a group whose host runs it without a seat doesn't start it: the host does", async () => {
    const other = await playerSeat();
    const group = await groupWith({ hostPlays: false, others: [other], size: 2 });
    assert.equal((await join(group.id, await newSignedInPlayer())).status, 200);
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version, (await membersOf(group.id)).length], ["waiting", 1, 2]);
  });

  test("joining a group you're already in changes nothing", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], size: 4 });
    const res = await join(group.id, other.player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: group.id });
    assert.deepEqual(await memberIds(group.id), [group.host.id, other.id]);
    assert.equal((await groupRow(group.id)).version, 0);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a draft that has started takes no new players (400) and its seats are unchanged", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active" });
    assert.deepEqual(await errorOf(await join(group.id, await newSignedInPlayer())), {
      status: 400,
      error: "This draft has already started.",
    });
    assert.deepEqual(
      await memberIds(group.id),
      group.seats.map((s) => s.id),
    );
  });

  test("a full group that hasn't started takes no one else (400)", async () => {
    const group = await groupWith({ hostPlays: false, others: [await playerSeat(), await playerSeat()], size: 2 });
    assert.deepEqual(await errorOf(await join(group.id, await newSignedInPlayer())), {
      status: 400,
      error: "This match is full.",
    });
    assert.deepEqual(
      await memberIds(group.id),
      group.seats.map((s) => s.id),
    );
    assert.equal((await groupRow(group.id)).version, 0);
  });

  test("a cancelled group takes no one (400)", async () => {
    const group = await groupWith({ size: 4, status: "cancelled" });
    assert.equal((await errorOf(await join(group.id, await newSignedInPlayer()))).status, 400);
    assert.deepEqual(await memberIds(group.id), [group.host.id]);
  });

  test("a signed-out visitor can't join (401) and no seat is taken", async () => {
    const group = await groupWith({ size: 4 });
    assert.equal((await errorOf(await join(group.id, null))).status, 401);
    assert.deepEqual(await memberIds(group.id), [group.host.id]);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null, undefined]) {
      assert.deepEqual(await errorOf(await join(id, player)), { status: 400, error: "Bad match id." }, String(id));
    }
  });

  test("a group that doesn't exist is not found (404)", async () => {
    assert.equal((await errorOf(await join(randomUUID(), await newSignedInPlayer()))).status, 404);
  });
});

// ── Race (run alone: it wraps fetch) ─────────────────────────────────────────

test("when someone else takes the last seat just before this join lands, the joiner is taken back out (400)", async () => {
  const group = await groupWith({ hostPlays: false, others: [await playerSeat()], size: 2 });
  const rival = await playerSeat("Rival GM");
  const joiner = await newSignedInPlayer("Late GM");
  const res = await withCompetingWrite(
    { method: "POST", table: "group_members", groupId: group.id },
    async () => {
      const seat = await admin
        .from("group_members")
        .insert({ match_id: group.id, user_id: rival.id, name: rival.name });
      assert.equal(seat.error, null);
    },
    () => join(group.id, joiner),
  );
  assert.deepEqual(await errorOf(res), { status: 400, error: "This match just filled up." });
  assert.deepEqual(await memberIds(group.id), [group.seats[0].id, rival.id], "the rival keeps the seat");
  assert.equal((await groupRow(group.id)).status, "waiting");
});
