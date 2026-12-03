/**
 * Action: anyone reads today's poll (GET /api/poll?vid=<browser id>): the
 * day's two modes, the counts (people plus the bots' even split so far) and
 * the caller's own vote. Runs against the local Supabase stack.
 *
 * Sad path: n/a, a public read; nothing is refused.
 *
 * Shared state: the poll is keyed by the Eastern day. Each test freezes the
 * clock (Date only) on a day of its own far in the future (`farOffInstant`),
 * so every vote on that day's poll is the test's own.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { botVotes, pollDay, pollFor } from "@/domain/progression/dailyPoll";
import { newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { check, farOffInstant, frozenAt, getReq, insertVotes } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/poll/route"));
});

/** 08:00 UTC: 3-4 AM Eastern, before any bot votes. */
const EARLY = { utcHour: 8 };

// ── Happy path ────────────────────────────────────────────────────────────────

test("a visitor sees the day's poll and the people's counts, and no vote of their own", async () => {
  const at = farOffInstant(EARLY);
  const day = pollDay(at);
  await frozenAt(at, async () => {
    await insertVotes(day, [0, 0, 1]);
    const res = await GET(getReq("/api/poll"));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { poll: pollFor(day), counts: [2, 1], mine: null });
  });
});

test("a visitor who voted from this browser sees their own vote", async () => {
  const at = farOffInstant(EARLY);
  const day = pollDay(at);
  await frozenAt(at, async () => {
    const [, mineVid] = await insertVotes(day, [0, 1]);
    const json = await (await GET(getReq(`/api/poll?vid=${mineVid}`))).json();
    assert.deepEqual([json.counts, json.mine], [[1, 1], 1]);
  });
});

test("a signed-in player sees the vote stored under their account", async () => {
  const player = await newSignedInPlayer();
  const at = farOffInstant(EARLY);
  const day = pollDay(at);
  await frozenAt(at, async () => {
    check(
      await admin.from("poll_votes").insert({ poll: day, voter: player.id, user_id: player.id, choice: 0 }),
      "vote",
    );
    const json = await (await GET(getReq("/api/poll", player))).json();
    assert.deepEqual([json.counts, json.mine], [[1, 0], 0]);
  });
});

test("late in the day every bot has voted: half on each side, added to the people's counts", async () => {
  // 04:30 UTC in January is 11:30 PM Eastern (standard time) the day before: after the last bot's moment (11 PM).
  const at = farOffInstant({ month: 1, day: 15, utcHour: 4, minute: 30 });
  const day = pollDay(at);
  const half = botVotes() / 2;
  await frozenAt(at, async () => {
    await insertVotes(day, [1]);
    const json = await (await GET(getReq("/api/poll"))).json();
    assert.equal(json.poll.id, day);
    assert.deepEqual(json.counts, [half, half + 1]);
  });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a malformed browser id is ignored: the counts come back with no vote of the caller's", async () => {
  const at = farOffInstant(EARLY);
  const day = pollDay(at);
  await frozenAt(at, async () => {
    // Votes stored under those very ids (as if written some other way), so reading them as voters would show.
    const bad = ["short", "has space in it", "x".repeat(65)];
    check(
      await admin.from("poll_votes").insert(bad.map((vid) => ({ poll: day, voter: `v:${vid}`, choice: 1 }))),
      "votes",
    );
    for (const vid of bad) {
      const res = await GET(getReq(`/api/poll?vid=${encodeURIComponent(vid)}`));
      assert.equal(res.status, 200, vid);
      assert.deepEqual(await res.json(), { poll: pollFor(day), counts: [0, 3], mine: null }, vid);
    }
  });
});
