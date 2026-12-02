/**
 * Action: the host calls off a group before its draft starts (POST /api/group,
 * { op: "cancel", id }). Runs against the local Supabase stack: real sign-in,
 * real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { errorOf, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  groupRow,
  groupWith,
  guestJoins,
  guestPost,
  membersOf,
  playerSeat,
  withCompetingWrite,
} from "../../helpers/groupApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const cancel = (id: unknown, player: TestPlayer | null) => POST(post("/api/group", { op: "cancel", id }, player));

const NOT_ALLOWED = { status: 400, error: "Only the host can cancel, before the draft starts." };

// Each test owns its group and players, so they run side by side.
describe("cancel", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the host cancels a waiting group: it's cancelled, its version moves on and its members stay listed", async () => {
    const group = await groupWith({ others: [await playerSeat()], size: 4 });
    const res = await cancel(group.id, group.host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["cancelled", 1]);
    assert.equal((await membersOf(group.id)).length, 2);
  });

  test("a host who doesn't play can cancel their group", async () => {
    const group = await groupWith({ hostPlays: false, others: [await playerSeat()] });
    assert.equal((await cancel(group.id, group.host)).status, 200);
    assert.equal((await groupRow(group.id)).status, "cancelled");
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a member who isn't the host can't cancel (400) and the group stays waiting", async () => {
    const other = await playerSeat();
    const group = await groupWith({ others: [other] });
    assert.deepEqual(await errorOf(await cancel(group.id, other.player)), NOT_ALLOWED);
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["waiting", 0]);
  });

  test("a draft that has started can't be cancelled (400) and stays active", async () => {
    const group = await groupWith({ others: [await playerSeat()], status: "active" });
    assert.deepEqual(await errorOf(await cancel(group.id, group.host)), NOT_ALLOWED);
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["active", 0]);
  });

  test("an Online (public) lobby can't be cancelled by its host (400)", async () => {
    const group = await groupWith({ visibility: "public" });
    assert.deepEqual(await errorOf(await cancel(group.id, group.host)), {
      status: 400,
      error: "Online lobbies start on their own once every seat fills.",
    });
    assert.equal((await groupRow(group.id)).status, "waiting");
  });

  test("a guest can't cancel a group (403) and it stays waiting", async () => {
    const group = await groupWith({ size: 3 });
    const guest = await guestJoins(group.id);
    const res = await POST(guestPost({ op: "cancel", id: group.id }, guest));
    assert.deepEqual(await errorOf(res), {
      status: 403,
      error: "Guests can't do that. Sign in to create or manage games.",
    });
    assert.equal((await groupRow(group.id)).status, "waiting");
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a group id that isn't text up to 64 characters is refused (400)", async () => {
    const group = await groupWith();
    for (const id of ["x".repeat(65), 5, null]) {
      assert.deepEqual(
        await errorOf(await cancel(id, group.host)),
        { status: 400, error: "Bad match id." },
        String(id),
      );
    }
    assert.equal((await groupRow(group.id)).status, "waiting");
  });

  test("a group that doesn't exist is not found (404)", async () => {
    const group = await groupWith();
    assert.equal((await errorOf(await cancel(randomUUID(), group.host))).status, 404);
  });
});

// ── Race (run alone: it wraps fetch) ─────────────────────────────────────────

test("when someone joins just as the host cancels, the cancel is refused (409) and the group stays open with the join", async () => {
  const group = await groupWith({ size: 3 });
  const joiner = await playerSeat("Late GM");
  const res = await withCompetingWrite(
    { method: "PATCH", table: "group_matches", groupId: group.id },
    async () => {
      // A real join landing first: their seat, and the version moved on.
      await admin.from("group_members").insert({ match_id: group.id, user_id: joiner.id, name: joiner.name });
      await admin.from("group_matches").update({ version: 1 }).eq("id", group.id);
    },
    () => cancel(group.id, group.host),
  );
  assert.deepEqual(await errorOf(res), { status: 409, error: "The group just changed. Try again." });
  const row = await groupRow(group.id);
  assert.deepEqual([row.status, row.version], ["waiting", 1]);
  assert.deepEqual(
    (await membersOf(group.id)).map((m) => m.user_id),
    [group.host.id, joiner.id],
  );
});
