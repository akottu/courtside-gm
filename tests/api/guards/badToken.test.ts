/**
 * Action: a caller sends a token the real sign-in service rejects to a route
 * that identifies its caller by sign-in. Three kinds: a real token with its
 * user id swapped for another player's (tampered), a correctly signed token
 * past its expiry, and a made-up string. Each is refused with 401/403 and
 * `{ error }`, and nothing is written.
 *
 * Routes that accept group-draft guests also refuse a guest id and token that
 * aren't a guest session.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  acceptsGuests,
  assertRefused,
  expiredToken,
  guardRequest,
  handlerOf,
  settle,
  signedIn,
  tamperedToken,
  watchStack,
  type RouteHandler,
} from "../../helpers/guardsApi";
import { randomUUID } from "node:crypto";

useLocalStack();
const stack = watchStack();

// Starting state shared by every test in this file and never changed by them:
// a real player (whose token is tampered with or re-signed as expired) and the
// player they try to pass as.
let player: TestPlayer;
let other: TestPlayer;
before(async () => {
  [player, other] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
});

async function expectRefusedWith(route: RouteHandler, headers: Record<string, string>) {
  const handler = await handlerOf(route);
  stack.reset();
  // Database offline (sign-in still real), so a broken guard can't do real work in the shared test database.
  const res = await stack.offline(() => handler(guardRequest(route.path, route.method, headers)));
  await assertRefused(res, route.label);
  await settle();
  assert.deepEqual(stack.writes(), [], "no write reached the database");
}

test("the scan finds the signed-in handlers", () => {
  assert.ok(signedIn().length >= 15, `only ${signedIn().length} signed-in handlers found`);
});

for (const route of signedIn()) {
  test(`${route.label} refuses a real token tampered to name another player`, async () => {
    await expectRefusedWith(route, { authorization: `Bearer ${tamperedToken(player, other.id)}` });
  });

  test(`${route.label} refuses a correctly signed but expired token`, async () => {
    await expectRefusedWith(route, { authorization: `Bearer ${expiredToken(player)}` });
  });

  test(`${route.label} refuses a made-up token`, async () => {
    await expectRefusedWith(route, { authorization: "Bearer not-a-real-token" });
  });

  if (acceptsGuests(route.file)) {
    test(`${route.label} refuses a guest id and token that aren't a guest session`, async () => {
      await expectRefusedWith(route, { "x-guest-id": `guest-${randomUUID()}`, "x-guest-token": randomUUID() });
    });
  }
}
