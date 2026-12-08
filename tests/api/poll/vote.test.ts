/**
 * Action: a visitor or signed-in player votes on today's poll
 * (POST /api/poll, { choice: 0 | 1, vid }). One vote per account or browser,
 * and it's final. Runs against the local Supabase stack.
 *
 * Shared state: the poll is keyed by the Eastern day. Each test freezes the
 * clock (Date only) at 08:00 UTC on a day of its own far in the future
 * (`farOffInstant`), so every vote on that day's poll is the test's own, and
 * at that hour (3-4 AM Eastern) no bot has voted yet, so the counts are
 * exactly the people's.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { pollDay, pollFor } from "@/domain/progression/dailyPoll";
import { COINS } from "@/domain/progression/coins";
import { coinsOf, paidFrom } from "../../helpers/payoutApi";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { farOffInstant, frozenAt, insertVotes, newVid, pollVotes, postReq } from "../../helpers/siteApi";

useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/poll/route"));
});

const vote = (body: unknown, player?: TestPlayer | null, ua = "Mozilla/5.0") =>
  POST(postReq("/api/poll", body, { player, headers: { "user-agent": ua } }));

/** Runs `action` on a day of the test's own, before any bot votes; passes it the day. */
const onOwnDay = <T>(action: (day: string) => Promise<T>) => {
  const at = farOffInstant({ utcHour: 8 });
  return frozenAt(at, () => action(pollDay(at)));
};

// ── Happy path ────────────────────────────────────────────────────────────────

test("a signed-in player's vote is stored under their account, today's counts and their pick come back, and it pays them", async () => {
  const player = await newSignedInPlayer();
  const [before] = await coinsOf([player.id]);
  await onOwnDay(async (day) => {
    const res = await vote({ choice: 1 }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { poll: pollFor(day), counts: [0, 1], mine: 1, coins: COINS.POLL_VOTE });
    assert.deepEqual(await pollVotes(day), [{ voter: player.id, user_id: player.id, choice: 1 }]);
    assert.deepEqual(await paidFrom([player.id], "poll"), [[0, day, COINS.POLL_VOTE]]);
  });
  assert.deepEqual(await coinsOf([player.id]), [before + COINS.POLL_VOTE]);
});

test("a signed-out visitor's vote is stored under their browser id, with no account", async () => {
  const vid = newVid();
  await onOwnDay(async (day) => {
    await insertVotes(day, [1]);
    const res = await vote({ choice: 0, vid });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.deepEqual([json.counts, json.mine, json.coins], [[1, 1], 0, 0], "no account, no coins");
    assert.deepEqual(
      (await pollVotes(day)).find((v) => v.voter === `v:${vid}`),
      { voter: `v:${vid}`, user_id: null, choice: 0 },
    );
  });
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a second vote from the same person is ignored: the first choice stays and isn't counted twice", async () => {
  const vid = newVid();
  await onOwnDay(async (day) => {
    assert.equal((await vote({ choice: 0, vid })).status, 200);
    const res = await vote({ choice: 1, vid });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.deepEqual([json.counts, json.mine], [[1, 0], 0]);
    assert.deepEqual(await pollVotes(day), [{ voter: `v:${vid}`, user_id: null, choice: 0 }]);
  });
});

test("a signed-in player's second vote the same day pays nothing more", async () => {
  const player = await newSignedInPlayer();
  await onOwnDay(async (day) => {
    await vote({ choice: 0 }, player);
    const [paid] = await coinsOf([player.id]);
    const res = await vote({ choice: 1 }, player);
    assert.equal((await res.json()).coins, 0);
    assert.deepEqual(await coinsOf([player.id]), [paid]);
    assert.deepEqual(await paidFrom([player.id], "poll"), [[0, day, COINS.POLL_VOTE]]);
  });
});

test("a signed-in player who also sends a browser id votes as their account, so a new browser id can't vote again", async () => {
  const player = await newSignedInPlayer();
  await onOwnDay(async (day) => {
    await vote({ choice: 1, vid: newVid() }, player);
    const res = await vote({ choice: 0, vid: newVid() }, player);
    assert.equal((await res.json()).mine, 1);
    assert.deepEqual(await pollVotes(day), [{ voter: player.id, user_id: player.id, choice: 1 }]);
  });
});

test("a vote from a bot or crawler is skipped (204) and nothing is stored", async () => {
  await onOwnDay(async (day) => {
    for (const ua of ["Googlebot/2.1", "SomeCrawler", "HeadlessChrome/120"]) {
      const res = await vote({ choice: 0, vid: newVid() }, null, ua);
      assert.equal(res.status, 204, ua);
    }
    assert.deepEqual(await pollVotes(day), []);
  });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a choice that isn't 0 or 1, or a body that isn't JSON, is refused (400) and nothing is stored", async () => {
  await onOwnDay(async (day) => {
    for (const body of [{ choice: 2 }, { choice: "1" }, { choice: -1 }, { choice: null }, {}, "not json", [0]]) {
      const vid = newVid();
      const sent = typeof body === "object" && body && !Array.isArray(body) ? { ...body, vid } : body;
      assert.deepEqual(
        await errorOf(await vote(sent)),
        { status: 400, error: "Pick one of the two." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(await pollVotes(day), []);
  });
});

test("a vote with no account and no usable browser id is refused (400) and nothing is stored", async () => {
  await onOwnDay(async (day) => {
    for (const vid of [undefined, "short", "has spaces in it", "x".repeat(65), 12345678, "semi;colon-id"]) {
      assert.deepEqual(
        await errorOf(await vote({ choice: 0, vid })),
        { status: 400, error: "Couldn't tell who's voting." },
        String(vid),
      );
    }
    const stale = { id: "00000000-0000-0000-0000-000000000000", token: "not-a-real-token" };
    assert.equal((await errorOf(await vote({ choice: 0 }, stale))).status, 400, "a bad token with no browser id");
    assert.deepEqual(await pollVotes(day), []);
  });
});
