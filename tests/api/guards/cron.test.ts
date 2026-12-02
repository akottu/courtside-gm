/**
 * Action: a request reaches a cron route (the ones guarded by cronAuthError).
 * They run only with `Authorization: Bearer <CRON_SECRET>`; any other caller
 * is refused (401) and, when CRON_SECRET isn't set at all, every request is
 * refused (500) rather than the job being left open. Refused requests write
 * nothing.
 *
 * CRON_SECRET is set inside each test and put back afterwards. A request with
 * the right secret runs with the database offline and no service key, so the
 * job stops right after the guard (a missing key or client is a 500, which is
 * fine): it must get past the guard and never reach anything off this machine.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  assertRefused,
  guardRequest,
  handlerOf,
  isCron,
  routeHandlers,
  settle,
  watchStack,
  withCronSecret,
} from "../../helpers/guardsApi";

useLocalStack();
const stack = watchStack();
const SECRET = "cron-test-secret";

const cronRoutes = routeHandlers().filter((h) => isCron(h.file));

// Starting state shared by the tests here and never changed by them: a real signed-in player.
let player: TestPlayer;
before(async () => {
  player = await newSignedInPlayer();
});

test("the scan finds the cron jobs", () => {
  assert.ok(cronRoutes.length >= 4, `only ${cronRoutes.length} cron handlers found`);
});

for (const route of cronRoutes) {
  // Always with the database offline, so a broken guard can't run the job against the shared test database.
  const call = async (headers: Record<string, string>) => {
    const handler = await handlerOf(route);
    return stack.offline(() => handler(guardRequest(route.path, route.method, headers)));
  };

  test(`${route.label} refuses a wrong secret (401) and writes nothing`, async () => {
    stack.reset();
    const res = await withCronSecret(SECRET, () => call({ authorization: `Bearer ${SECRET}-wrong` }));
    await assertRefused(res, route.label);
    assert.equal(res.status, 401);
    await settle();
    assert.deepEqual(stack.writes(), []);
  });

  test(`${route.label} refuses a signed-in player's token (401) and writes nothing`, async () => {
    stack.reset();
    const res = await withCronSecret(SECRET, () => call({ authorization: `Bearer ${player.token}` }));
    assert.equal((await errorOf(res)).status, 401);
    await settle();
    assert.deepEqual(stack.writes(), []);
  });

  test(`${route.label} refuses every request while CRON_SECRET isn't set (500) and writes nothing`, async () => {
    stack.reset();
    for (const authorization of [`Bearer ${SECRET}`, "Bearer undefined", "Bearer ", ""]) {
      const res = await withCronSecret(undefined, () => call(authorization ? { authorization } : {}));
      assert.equal((await errorOf(res)).status, 500, JSON.stringify(authorization));
    }
    await settle();
    assert.deepEqual(stack.writes(), []);
  });

  test(`${route.label} runs with the right secret, reaching nothing off this machine`, async () => {
    stack.reset();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY; // the job can't start a fresh database client
    let res: Response;
    try {
      res = await withCronSecret(SECRET, () => stack.offline(() => call({ authorization: `Bearer ${SECRET}` })));
    } finally {
      process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKey;
    }
    assert.ok(
      res.status !== 401 && res.status !== 403,
      `${route.label}: refused with the right secret (${res.status})`,
    );
    await settle();
    assert.deepEqual(stack.outside(), [], "nothing outside this machine was called");
  });
}
