/**
 * Action: a signed-in player who isn't in the `admins` table calls an admin
 * route. Each refuses with 403 and `{ error }`, and writes nothing.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { guardRequest, guarded, handlerOf, isAdmin, settle, watchStack } from "../../helpers/guardsApi";

useLocalStack();
const stack = watchStack();

const adminRoutes = guarded().filter((h) => isAdmin(h.file));

// Starting state shared by every test here and never changed by them: a real, signed-in, non-admin player.
let player: TestPlayer;
before(async () => {
  player = await newSignedInPlayer();
});

test("the scan finds the admin routes", () => {
  assert.ok(adminRoutes.length >= 4, `only ${adminRoutes.length} admin handlers found`);
});

for (const route of adminRoutes) {
  test(`${route.label} refuses a signed-in player who isn't an admin (403) and writes nothing`, async () => {
    const handler = await handlerOf(route);
    stack.reset();
    const res = await handler(guardRequest(route.path, route.method, { authorization: `Bearer ${player.token}` }));
    assert.equal((await errorOf(res)).status, 403, route.label);
    await settle();
    assert.deepEqual(stack.writes(), [], "no write reached the database");
  });
}
