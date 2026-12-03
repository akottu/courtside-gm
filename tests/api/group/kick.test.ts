/**
 * Action: the host removes someone from a waiting group (POST /api/group,
 * { op: "kick", id, userId }). Runs against the local Supabase stack: real
 * sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { cpuSeat, groupRow, groupWith, guestJoins, guestPost, membersOf, playerSeat } from "../../helpers/groupApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const kick = (id: unknown, userId: unknown, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "kick", id, userId }, player));

const memberIds = async (id: string) => (await membersOf(id)).map((m) => m.user_id);

describe("kick", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host kicks a GM from a waiting group: their seat is gone and the version moves on", async () => {
    const kicked = await playerSeat("Kicked");
    const stays = await playerSeat("Stays");
    const group = await groupWith({ others: [kicked, stays], size: 4 });
    const res = await kick(group.id, kicked.id, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await memberIds(group.id), [group.host.id, stays.id]);
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["waiting", 1]);
  });

  test("the host kicks a CPU seat", async () => {
    const cpu = cpuSeat();
    const group = await groupWith({ others: [cpu], size: 4 });
    assert.equal((await kick(group.id, cpu.id, group.host)).status, 200);
    assert.deepEqual(await memberIds(group.id), [group.host.id]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a member who isn't the host can't kick anyone (403) and every seat stays", async () => {
    const a = await playerSeat();
    const b = await playerSeat();
    const group = await groupWith({ others: [a, b], size: 4 });
    assert.deepEqual(await errorOf(await kick(group.id, b.id, a.player)), {
      status: 403,
      error: "Only the host can kick members.",
    });
    assert.deepEqual(await memberIds(group.id), [group.host.id, a.id, b.id]);
    assert.equal((await groupRow(group.id)).version, 0);
  });

  test("a guest can't kick (403), even someone else in their lobby", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], size: 4 });
    const guest = await guestJoins(group.id);
    const res = await POST(guestPost({ op: "kick", id: group.id, userId: other.id }, guest));
    assert.deepEqual(await errorOf(res), {
      status: 403,
      error: "Guests can't do that. Sign in to create or manage games.",
    });
    assert.deepEqual(await memberIds(group.id), [group.host.id, other.id, guest.guestId]);
  });

  test("the host of an Online (public) lobby can't kick (400)", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], size: 4, visibility: "public" });
    assert.deepEqual(await errorOf(await kick(group.id, other.id, group.host)), {
      status: 400,
      error: "Online lobbies start on their own once every seat fills.",
    });
    assert.deepEqual(await memberIds(group.id), [group.host.id, other.id]);
  });

  test("nobody can be kicked once the draft has started (400)", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], status: "active" });
    assert.deepEqual(await errorOf(await kick(group.id, other.id, group.host)), {
      status: 400,
      error: "You can only kick before the draft starts.",
    });
    assert.deepEqual(await memberIds(group.id), [group.host.id, other.id]);
  });

  test("the host can't kick themselves (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], size: 4 });
    assert.deepEqual(await errorOf(await kick(group.id, group.host.id, group.host)), {
      status: 400,
      error: "You can't kick yourself.",
    });
    assert.equal((await membersOf(group.id)).length, 2);
  });

  test("kicking someone who isn't in the group is not found (404) and nothing changes", async () => {
    const group = await groupWith({ others: [await playerSeat()], size: 4 });
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await kick(group.id, outsider.id, group.host)), {
      status: 404,
      error: "That player isn't in this match.",
    });
    assert.equal((await membersOf(group.id)).length, 2);
    assert.equal((await groupRow(group.id)).version, 0);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing or non-text userId names nobody (404) and nobody is kicked", async () => {
    const group = await groupWith({ others: [await playerSeat()], size: 4 });
    for (const userId of [undefined, null, 5, ""]) {
      assert.equal((await errorOf(await kick(group.id, userId, group.host))).status, 404, String(userId));
    }
    assert.equal((await membersOf(group.id)).length, 2);
  });

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const group = await groupWith({ others: [await playerSeat()], size: 4 });
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(
        await errorOf(await kick(id, group.seats[1].id, group.host)),
        { status: 400, error: "Bad match id." },
        String(id),
      );
    }
    assert.equal((await membersOf(group.id)).length, 2);
  });

  test("a group that doesn't exist is not found (404)", async () => {
    const player = await newSignedInPlayer();
    assert.equal((await errorOf(await kick(randomUUID(), randomUUID(), player))).status, 404);
  });
});
