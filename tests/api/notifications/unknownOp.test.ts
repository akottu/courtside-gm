/**
 * Action: a signed-in player sends POST /api/notifications without a valid op
 * (no body, not JSON, no op, an op the route doesn't have). Refused with 400
 * and `{ error }`; nothing is listed, marked or sent.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, post, useLocalStack } from "../../helpers/localSupabase";
import { addNotifications, notificationsOf } from "../../helpers/guardsApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/notifications/route"));
});

test("a body that isn't JSON, has no op, or names an unknown op is refused (400) and changes nothing", async () => {
  const player = await newSignedInPlayer();
  await addNotifications(player.id, [{}]);
  const before = await notificationsOf(player.id);
  for (const body of ["nope", "", "null", {}, { op: "send_to_everyone", all: true }, { op: "MARK_READ", all: true }]) {
    assert.equal(
      (await errorOf(await POST(post("/api/notifications", body, player)))).status,
      400,
      JSON.stringify(body),
    );
  }
  assert.deepEqual(await notificationsOf(player.id), before);
});

test("a signed-out visitor with no op is refused for not being signed in (401), before the body is read", async () => {
  assert.equal((await errorOf(await POST(post("/api/notifications", {}, null)))).status, 401);
});
