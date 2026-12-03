/**
 * Action: a visitor with no credentials calls an endpoint on the approved
 * public list (docs/standards/architecture-standards.md §2). The list must
 * name real routes, and each listed endpoint must answer without sign-in;
 * otherwise the list and the code disagree.
 *
 * The public endpoints are called with the database offline (every request to
 * the local stack answered with an error), so a bot tick, poll vote or funnel
 * event never lands in the shared test database.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { useLocalStack } from "../../helpers/localSupabase";
import {
  METHODS,
  approvedPublic,
  guardRequest,
  handlerOf,
  isPublic,
  routeFiles,
  routeHandlers,
  settle,
  watchStack,
} from "../../helpers/guardsApi";

useLocalStack();
const stack = watchStack();

test("every public endpoint in the standards is a real route", () => {
  const routes = new Set(routeFiles().map((r) => r.path));
  const listed = Array.from(approvedPublic().keys());
  assert.ok(listed.length >= 5, `the public list was read (${listed.length} rows)`);
  assert.deepEqual(
    listed.filter((path) => !routes.has(path)),
    [],
    "listed but no route file",
  );
});

test("every public endpoint answers a caller with no credentials", async () => {
  const pub = routeHandlers().filter((h) => isPublic(h.path, h.method));
  assert.ok(pub.length >= 8, `public handlers found: ${pub.length}`);
  const refused: string[] = [];
  for (const route of pub) {
    const handler = await handlerOf(route);
    const res = await stack.offline(() => handler(guardRequest(route.path, route.method)));
    if (res.status === 401 || res.status === 403) refused.push(`${route.label} (${res.status})`);
  }
  await settle();
  assert.deepEqual(refused, [], "listed as public but refuse a signed-out caller");
  assert.deepEqual(stack.outside(), [], "nothing outside this machine was called");
});

test("the source scan finds exactly the handlers each route module exports", async () => {
  for (const { path, file } of routeFiles()) {
    const mod = (await import("@/" + file.slice("src/".length, -".ts".length))) as Record<string, unknown>;
    const exported = METHODS.filter((m) => typeof mod[m] === "function");
    const scanned = routeHandlers()
      .filter((h) => h.file === file)
      .map((h) => h.method);
    assert.deepEqual(scanned, exported, path);
  }
});
