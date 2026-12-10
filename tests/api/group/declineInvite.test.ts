/**
 * Action: someone invited to a waiting group turns it down (POST /api/group,
 * { op: "decline_invite", id }): they're marked declined on the game's list
 * and the host is told. Taking a seat instead takes them off the list
 * (tests/api/group/join.test.ts). Runs against the local Supabase stack: real
 * sign-in, real database, the real route.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupWith } from "../../helpers/groupApi";
import { notificationsOf, watchRequests } from "../../helpers/matchApi";

const { admin } = useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const decline = (id: unknown, player: TestPlayer) => POST(post("/api/group", { op: "decline_invite", id }, player));

/** Starting state: a waiting Sealed List whose host invited `name`. */
async function invitedTo(name = "Invitee") {
  const group = await groupWith({ size: 4, mode: "sealed-list" });
  const invitee = await newSignedInPlayer(name);
  await admin
    .from("group_matches")
    .update({ invited: [{ id: invitee.id, name }] })
    .eq("id", group.id);
  return { group, invitee };
}

describe("decline_invite", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the invitee declines: marked declined on the list, the host told, no seat taken", async () => {
    const { group, invitee } = await invitedTo("Nope");
    const res = await decline(group.id, invitee);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    const row = await groupRow(group.id);
    assert.deepEqual(row.invited, [{ id: invitee.id, name: "Nope", declined: true }]);
    assert.equal(row.status, "waiting");
    assert.deepEqual(await notificationsOf(group.host.id), [
      { type: "group_invite", title: "Nope declined your invite", link: `/group/${group.id}` },
    ]);
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("someone with no waiting invite can't decline (403), nor can they twice", async () => {
    const { group, invitee } = await invitedTo();
    const stranger = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await decline(group.id, stranger)), {
      status: 403,
      error: "There's no invite of yours to decline.",
    });
    assert.equal((await decline(group.id, invitee)).status, 200);
    assert.equal((await errorOf(await decline(group.id, invitee))).status, 403);
    assert.equal((await notificationsOf(group.host.id)).length, 1, "the host is told once");
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a bad or unknown game id is refused", async () => {
    const someone = await newSignedInPlayer();
    assert.equal((await errorOf(await decline("not-a-uuid", someone))).status, 400);
    assert.equal((await errorOf(await decline("00000000-0000-4000-8000-000000000000", someone))).status, 404);
  });
});
