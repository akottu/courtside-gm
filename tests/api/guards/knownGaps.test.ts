/**
 * Action: a caller with no credentials calls a handler on KNOWN_GAPS
 * (tests/helpers/guardsApi.ts): routes that answer without sign-in but aren't
 * on the approved public list, each tracked in docs/standards/violations.md.
 * Each must still be open; once one refuses, it's fixed and comes off the list
 * (and off violations.md).
 *
 * Called with the database offline, so a gap that writes writes nothing to
 * the shared test database. The list is empty now: this file runs no tests
 * until a gap is added.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { useLocalStack } from "../../helpers/localSupabase";
import { KNOWN_GAPS, guardRequest, handlerOf, routeHandlers, settle, watchStack } from "../../helpers/guardsApi";

useLocalStack();
const stack = watchStack();

for (const gap of Array.from(KNOWN_GAPS)) {
  test(`${gap} still answers a caller with no credentials (take it off KNOWN_GAPS once it refuses)`, async () => {
    const route = routeHandlers().find((h) => h.label === gap);
    assert.ok(route, `${gap} exists`);
    const handler = await handlerOf(route);
    const res = await stack.offline(() => handler(guardRequest(route.path, route.method)));
    assert.ok(
      res.status !== 401 && res.status !== 403,
      `${gap} now refuses (${res.status}): remove it from KNOWN_GAPS`,
    );
    await settle();
    assert.deepEqual(stack.outside(), []);
  });
}
