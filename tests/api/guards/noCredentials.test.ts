/**
 * Action: a caller with no credentials (no token, no guest session, no cron
 * secret) calls a route that isn't on the approved public list. Every such
 * handler refuses with 401/403 and `{ error }`, and asks the database to change
 * nothing: a route that wrote before checking who's calling fails here, even
 * if it refuses afterwards.
 *
 * Writes are watched at the database's door (every request this process
 * sends the local stack), with the database offline during the call so a
 * broken guard can't change the shared test database.
 *
 * One test per handler, found by reading src/app/api, so a new route that
 * forgets its credentials check fails here without anyone adding a test.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { useLocalStack } from "../../helpers/localSupabase";
import {
  assertRefused,
  guardRequest,
  guarded,
  handlerOf,
  isCron,
  settle,
  watchStack,
  withCronSecret,
} from "../../helpers/guardsApi";

useLocalStack();
const stack = watchStack();

test("the scan finds the guarded handlers", () => {
  assert.ok(guarded().length >= 20, `only ${guarded().length} guarded handlers found`);
});

for (const route of guarded()) {
  test(`${route.label} refuses a caller with no credentials and writes nothing`, async () => {
    const handler = await handlerOf(route);
    stack.reset();
    // Database offline, so a broken guard can't do real work in the shared test database.
    // Cron routes: the secret is set (as in production) but the caller doesn't send it.
    const call = () => stack.offline(() => handler(guardRequest(route.path, route.method)));
    const res = isCron(route.file) ? await withCronSecret("cron-test-secret", call) : await call();
    await assertRefused(res, route.label);
    await settle();
    assert.deepEqual(stack.writes(), [], "no write reached the database");
    assert.deepEqual(stack.outside(), [], "nothing outside this machine was called");
  });
}
