/**
 * Action: a player's device asks for the AI recap of a finished head-to-head
 * match (POST /api/match, { op: "recap", id }). The first device to ask claims
 * it (version-checked), the model is called once, and the one shared recap is
 * stored on the match's series for both players. Runs against the local
 * Supabase stack: real sign-in, real database, the real route; the Anthropic
 * API is faked (tests/helpers/outsideServices.ts).
 *
 * One fake model serves the whole file (it sets ANTHROPIC_API_KEY and wraps
 * fetch for the process), so the tests can run at once: each match's host has
 * a unique name, and the fake answers and counts each prompt by that name.
 */
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { RECAP_CLAIM_MS, type MatchRow } from "@/domain/pvp/pvp";
import { errorOf, newSignedInPlayer, uniqueTag, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { withFakeAnthropic, type AiRequest } from "../../helpers/outsideServices";
import {
  activeMatch,
  agoIso,
  bumpMatch,
  finishedMatch,
  matchRequest,
  noSuchMatch,
  opponentNamed,
  setMatch,
  storedMatch,
  versionCheckedWrite,
  watchRequests,
  withRace,
} from "../../helpers/matchApi";

useLocalStack();
watchRequests();
let POST: (request: Request) => Promise<Response>;

/** What the fake model does for each test's match, keyed by the host's unique name. */
const models = new Map<string, { text: string | null; prompts: string[] }>();
function answer(req: AiRequest): string | null {
  for (const [name, model] of Array.from(models)) {
    if (req.prompt.includes(name)) {
      model.prompts.push(req.prompt);
      return model.text;
    }
  }
  return null;
}
let stopModel = () => {};
let modelStopped: Promise<unknown> = Promise.resolve();

before(async () => {
  ({ POST } = await import("@/app/api/match/route"));
});

/** Starts the fake model for the tests in a describe block, and stops it after them. */
function withModel() {
  before(() => {
    const running = new Promise<void>((resolve) => (stopModel = resolve));
    modelStopped = withFakeAnthropic(answer, () => running);
  });
  after(async () => {
    stopModel();
    await modelStopped;
  });
}

const recap = (body: Record<string, unknown>, player?: TestPlayer | null) =>
  POST(matchRequest({ op: "recap", ...body }, player));

const RECAP_TEXT = "Host took it in four behind a monster game from their center.";

const recapOf = (m: MatchRow) => ({ recap: m.series?.recap ?? null, version: m.version });

/**
 * Starting state: a sealed match between `hostId` and `guestId` that's over,
 * and the fake model's answer for it (`text`, or null: the model fails).
 * `prompts()` lists what the model was asked about this match.
 */
async function finishedWithModel(hostId: string, guestId: string, text: string | null = RECAP_TEXT) {
  const hostName = `Host ${uniqueTag()}`;
  const model = { text, prompts: [] as string[] };
  models.set(hostName, model);
  const match = await finishedMatch(hostId, guestId, { host_name: hostName });
  return { match, prompts: () => model.prompts };
}

/** Starting state: a signed-in host and an opponent in a sealed match that's over. */
async function finished(text: string | null = RECAP_TEXT) {
  const host = await newSignedInPlayer();
  const guest = await opponentNamed("Guest");
  return { host, guest, ...(await finishedWithModel(host.id, guest, text)) };
}

// Every test owns its players and matches, so they run at once.
describe('POST /api/match { op: "recap" }', { concurrency: true }, () => {
  withModel();

  // ── Happy path ──────────────────────────────────────────────────────────────

  test("the first ask for a finished match's recap calls the model once and stores its text on the series", async () => {
    const { host, match, prompts } = await finished();
    const res = await recap({ id: match.id }, host);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(prompts().length, 1);
    assert.match(prompts()[0], /Guest/, "the prompt names both players");
    const after = await storedMatch(match.id);
    assert.deepEqual(recapOf(after), { recap: { text: RECAP_TEXT }, version: match.version + 2 });
    assert.deepEqual(
      { ...after.series, recap: undefined },
      { ...match.series, recap: undefined },
      "the result is kept",
    );
  });

  test("the guest's device can ask too", async () => {
    const host = await opponentNamed("Host");
    const guest = await newSignedInPlayer();
    const { match, prompts } = await finishedWithModel(host, guest.id);
    assert.equal((await recap({ id: match.id }, guest)).status, 200);
    assert.equal(prompts().length, 1);
    assert.deepEqual((await storedMatch(match.id)).series?.recap, { text: RECAP_TEXT });
  });

  test("when the model fails, the recap is stored as failed so the template one stands and nobody asks again", async () => {
    const { host, match, prompts } = await finished(null);
    assert.equal((await recap({ id: match.id }, host)).status, 200);
    assert.equal(prompts().length, 1);
    assert.deepEqual((await storedMatch(match.id)).series?.recap, { failed: true });
  });

  test("a claim older than a minute is taken over: the model is called and the recap written", async () => {
    const { host, match, prompts } = await finished();
    await setMatch(match.id, { series: { ...match.series!, recap: { pendingSince: agoIso(RECAP_CLAIM_MS + 5000) } } });
    assert.equal((await recap({ id: match.id }, host)).status, 200);
    assert.equal(prompts().length, 1);
    assert.deepEqual((await storedMatch(match.id)).series?.recap, { text: RECAP_TEXT });
  });

  // ── Sad path: valid request, nothing to do or not allowed ─────────────────────

  test("a recap that's already written isn't asked for again", async () => {
    const { host, match, prompts } = await finished();
    await setMatch(match.id, { series: { ...match.series!, recap: { text: "Already here." } } });
    assert.equal((await recap({ id: match.id }, host)).status, 200);
    assert.equal(prompts().length, 0);
    assert.deepEqual(recapOf(await storedMatch(match.id)), {
      recap: { text: "Already here." },
      version: match.version,
    });
  });

  test("a recap that failed before isn't asked for again", async () => {
    const { host, match, prompts } = await finished();
    await setMatch(match.id, { series: { ...match.series!, recap: { failed: true } } });
    assert.equal((await recap({ id: match.id }, host)).status, 200);
    assert.equal(prompts().length, 0);
    assert.deepEqual((await storedMatch(match.id)).series?.recap, { failed: true });
  });

  test("while the other device's claim is under a minute old, this one waits: no model call, the claim stands", async () => {
    const { host, match, prompts } = await finished();
    const claim = { pendingSince: agoIso(10_000) };
    await setMatch(match.id, { series: { ...match.series!, recap: claim } });
    assert.equal((await recap({ id: match.id }, host)).status, 200);
    assert.equal(prompts().length, 0);
    assert.deepEqual(recapOf(await storedMatch(match.id)), { recap: claim, version: match.version });
  });

  test("when the other device claims it first, this one backs off: no model call, their claim stands", async () => {
    const { host, match, prompts } = await finished();
    const claim = { pendingSince: new Date().toISOString() };
    const { result, raced } = await withRace(
      versionCheckedWrite(match.id),
      () => bumpMatch(match.id, { series: { ...match.series!, recap: claim } }),
      () => recap({ id: match.id }, host),
    );
    assert.equal(raced, 1);
    assert.equal(result.status, 200);
    assert.equal(prompts().length, 0);
    assert.deepEqual(recapOf(await storedMatch(match.id)), { recap: claim, version: match.version + 1 });
  });

  test("a match still being drafted gets no recap", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await activeMatch(host.id, guest);
    assert.equal((await recap({ id: match.id }, host)).status, 200);
    assert.deepEqual(recapOf(await storedMatch(match.id)), { recap: null, version: 1 });
  });

  test("someone outside the match can't ask for its recap (403): no model call", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const outsider = await newSignedInPlayer();
    const { match, prompts } = await finishedWithModel(host, guest);
    assert.deepEqual(await errorOf(await recap({ id: match.id }, outsider)), {
      status: 403,
      error: "You're not in this match.",
    });
    assert.equal(prompts().length, 0);
    assert.deepEqual(recapOf(await storedMatch(match.id)), { recap: null, version: match.version });
  });

  test("a match that doesn't exist is a 404", async () => {
    const player = await newSignedInPlayer();
    assert.deepEqual(await errorOf(await recap({ id: noSuchMatch() }, player)), {
      status: 404,
      error: "Match not found.",
    });
  });

  test("a signed-out visitor can't ask for a recap (401): no model call", async () => {
    const host = await opponentNamed("Host");
    const guest = await opponentNamed("Guest");
    const { match, prompts } = await finishedWithModel(host, guest);
    assert.equal((await errorOf(await recap({ id: match.id }, null))).status, 401);
    assert.equal(prompts().length, 0);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a missing, non-text or over-long match id is refused (400): no model call", async () => {
    const { host, match, prompts } = await finished();
    for (const body of [{}, { id: 7 }, { id: { not: "a string" } }, { id: "x".repeat(65) }]) {
      assert.deepEqual(
        await errorOf(await recap(body, host)),
        { status: 400, error: "Bad match id." },
        JSON.stringify(body),
      );
    }
    assert.equal(prompts().length, 0);
    assert.deepEqual(recapOf(await storedMatch(match.id)), { recap: null, version: match.version });
  });
});

// After the fake model is gone: the server has no AI key.
describe('POST /api/match { op: "recap" } with no AI key on the server', () => {
  test("nothing is claimed or written", async () => {
    const host = await newSignedInPlayer();
    const guest = await opponentNamed("Guest");
    const match = await finishedMatch(host.id, guest);
    assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
    assert.equal((await recap({ id: match.id }, host)).status, 200);
    assert.deepEqual(recapOf(await storedMatch(match.id)), { recap: null, version: match.version });
  });
});
