/**
 * Action: a GM gives up their seat in a group before its draft starts
 * (POST /api/group, { op: "leave", id }). Runs against the local Supabase
 * stack: real sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupWith, guestJoins, guestPost, membersOf, playerSeat } from "../../helpers/groupApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const leave = (id: unknown, player: TestPlayer | null) => POST(post("/api/group", { op: "leave", id }, player));

const memberIds = async (id: string) => (await membersOf(id)).map((m) => m.user_id);

describe("leave", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a member leaves a waiting group: their seat is gone, the others stay, and the version moves on", async () => {
    const leaver = await playerSeat("Leaver");
    const stayer = await playerSeat("Stayer");
    const group = await groupWith({ others: [leaver, stayer], size: 4 });
    const res = await leave(group.id, leaver.player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await memberIds(group.id), [group.host.id, stayer.id]);
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["waiting", 1]);
  });

  test("a guest leaves the lobby they joined with their guest token", async () => {
    const group = await groupWith({ size: 4 });
    const guest = await guestJoins(group.id);
    const res = await POST(guestPost({ op: "leave", id: group.id }, guest));
    assert.equal(res.status, 200);
    assert.deepEqual(await memberIds(group.id), [group.host.id]);
  });

  test("someone not in the group who 'leaves' it takes nobody's seat with them", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], size: 4 });
    assert.equal((await leave(group.id, await newSignedInPlayer())).status, 200);
    assert.deepEqual(await memberIds(group.id), [group.host.id, other.id]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a GM can't leave once the draft has started (400): their seat and the draft stay", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], status: "active" });
    assert.deepEqual(await errorOf(await leave(group.id, other.player)), {
      status: 400,
      error: "You can only leave before the draft starts.",
    });
    assert.deepEqual(await memberIds(group.id), [group.host.id, other.id]);
    const row = await groupRow(group.id);
    assert.deepEqual([row.version, row.state], [0, group.state]);
  });

  test("a GM can't leave a finished group (400)", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other], status: "done" });
    assert.equal((await errorOf(await leave(group.id, other.player))).status, 400);
    assert.deepEqual(await memberIds(group.id), [group.host.id, other.id]);
  });

  test("a signed-out visitor can't leave for anyone (401)", async () => {
    const group = await groupWith({ others: [await playerSeat()], size: 4 });
    assert.equal((await errorOf(await leave(group.id, null))).status, 401);
    assert.equal((await membersOf(group.id)).length, 2);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const id of ["x".repeat(65), 5, null, undefined]) {
      assert.deepEqual(await errorOf(await leave(id, player)), { status: 400, error: "Bad match id." }, String(id));
    }
  });

  test("a group that doesn't exist is not found (404)", async () => {
    assert.equal((await errorOf(await leave(randomUUID(), await newSignedInPlayer()))).status, 404);
  });
});
