/**
 * Action: any POST /api/group request, before it reaches an operation: who is
 * calling (a signed-in player or a guest with a token) and which op the body
 * names. The ops themselves have their own files here. Runs against the local
 * Supabase stack.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, post, useLocalStack } from "../../helpers/localSupabase";
import { groupRow, groupWith, guestJoins, guestPost } from "../../helpers/groupApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const send = (body: unknown, player?: Parameters<typeof post>[2]) => POST(post("/api/group", body, player));

describe("any group request", { concurrency: true }, () => {
  // ── Happy path: covered by every op's own file (create.test.ts, start.test.ts, …).

  // ── Sad path: valid request, not allowed ──────────────────────────────────────

  test("a signed-out visitor is refused (401) and the group is unchanged", async () => {
    const group = await groupWith();
    assert.equal((await errorOf(await send({ op: "cancel", id: group.id }, null))).status, 401);
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["waiting", 0]);
  });

  test("a guest whose token doesn't match their guest id is refused (401) and the group is unchanged", async () => {
    const group = await groupWith({ size: 3 });
    const guest = await guestJoins(group.id);
    const before = (await groupRow(group.id)).version;
    const res = await POST(guestPost({ op: "leave", id: group.id }, { ...guest, guestToken: crypto.randomUUID() }));
    assert.deepEqual(await errorOf(res), { status: 401, error: "Invalid guest session." });
    assert.equal((await groupRow(group.id)).version, before);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a body with no op, a non-text op, an array or text that isn't JSON is refused (400)", async () => {
    const player = await newSignedInPlayer();
    for (const body of [{}, { op: 5 }, "[]", "not json", "null"]) {
      assert.deepEqual(await errorOf(await send(body, player)), { status: 400, error: "Bad request." }, String(body));
    }
  });

  test("an op the route doesn't know is refused (400) and the group is unchanged", async () => {
    const group = await groupWith();
    assert.deepEqual(await errorOf(await send({ op: "steal", id: group.id }, group.host)), {
      status: 400,
      error: "Unknown action.",
    });
    const row = await groupRow(group.id);
    assert.deepEqual([row.status, row.version], ["waiting", 0]);
  });
});
