/**
 * Action: a request to POST /api/match that names no real op (no op, an op
 * that isn't text, an op the route doesn't have, or a body that isn't JSON),
 * or comes with no valid sign-in. The route's own checks, before any op runs.
 * There's no happy path here: every op's happy path is in its own file.
 * Runs against the local Supabase stack: real sign-in, real database, the real route.
 */
import { describe, test, before } from "node:test";
import assert from "node:assert/strict";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { activeMatch, matchRequest, opponentNamed, storedMatch, watchRequests } from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

const send = (body: unknown, player?: TestPlayer | null) => POST(matchRequest(body, player));

/** Starting state: a signed-in host in a match in progress. */
async function hostInMatch() {
  const host = await newSignedInPlayer();
  const match = await activeMatch(host.id, await opponentNamed("Guest"));
  return { host, match };
}

const unchanged = (m: Awaited<ReturnType<typeof storedMatch>>) => ({
  status: m.status,
  version: m.version,
  winner_id: m.winner_id,
});

// Every test owns its players and matches, so they run at once.
describe("POST /api/match with no real op", { concurrency: true }, () => {
  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a signed-out request is refused (401) and the match is untouched", async () => {
    const { match } = await hostInMatch();
    assert.deepEqual(await errorOf(await send({ op: "resign", id: match.id }, null)), {
      status: 401,
      error: "Sign in first.",
    });
    assert.deepEqual(unchanged(await storedMatch(match.id)), unchanged(match));
  });

  test("a token the sign-in service doesn't accept is refused (401) and the match is untouched", async () => {
    const { host, match } = await hostInMatch();
    const forged = { ...host, token: `${host.token.slice(0, -4)}AAAA` };
    assert.deepEqual(await errorOf(await send({ op: "resign", id: match.id }, forged)), {
      status: 401,
      error: "Your session expired. Sign in again.",
    });
    assert.deepEqual(unchanged(await storedMatch(match.id)), unchanged(match));
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a body with no op, an op that isn't text, or one that isn't JSON is refused (400)", async () => {
    const { host } = await hostInMatch();
    for (const body of [{}, "nope", "[]", { op: 7 }, { op: null }, { op: ["resign"] }]) {
      assert.deepEqual(await errorOf(await send(body, host)), { status: 400, error: "Bad request." }, String(body));
    }
  });

  test("an op the route doesn't have is refused (400) and the match is untouched", async () => {
    const { host, match } = await hostInMatch();
    for (const op of ["steal", "RESIGN", ""]) {
      assert.deepEqual(
        await errorOf(await send({ op, id: match.id }, host)),
        { status: 400, error: "Unknown action." },
        op,
      );
    }
    assert.deepEqual(unchanged(await storedMatch(match.id)), unchanged(match));
  });
});
