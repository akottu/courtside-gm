/**
 * Action: after saving a game, a signed-in player's app calls
 * POST /api/leaderboard-alert. If that player is in the weekly challenge's
 * top 5, the players at ranks 4-6 (not the caller) are emailed that their
 * spot may have changed, each at most once per Eastern day (email_sends).
 * Runs against the local Supabase stack.
 *
 * Invalid input: n/a, the route reads no body; the caller (their token) is the only input.
 *
 * Email (Resend) is faked: requests to api.resend.com are answered in the
 * test (`withFakeService`, with RESEND_API_KEY set for the test) and
 * recorded; nothing leaves the machine.
 *
 * Shared state: the challenge week and the day come from the clock. Each
 * test freezes the clock (Date only) at midday in a week of its own far in
 * the future (`farOffInstant`), so the week's leaderboard is only the test's
 * players.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { currentDay } from "@/domain/progression/missions";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import {
  check,
  emailOf,
  farOffInstant,
  frozenAt,
  quickPlayer,
  withFakeService,
  type FakeCall,
} from "../../helpers/siteApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/leaderboard-alert/route"));
});

const MAIL_HOST = "api.resend.com";
const RESEND = { RESEND_API_KEY: "re_test_not_real" };

/** Series results best first: ranks 1-7 on the week's leaderboard (margins 4, 3, 2, 1, -1, -2, -3). */
const RESULTS: [string, boolean][] = [
  ["4-0", true],
  ["4-1", true],
  ["4-2", true],
  ["4-3", true],
  ["4-3", false],
  ["4-2", false],
  ["4-1", false],
];

/**
 * Starting state: `count` players ranked 1..count on the frozen week's
 * challenge leaderboard, one game each.
 */
async function leaderboard(count: number): Promise<TestPlayer[]> {
  const players = await Promise.all(Array.from({ length: count }, () => quickPlayer()));
  const week = currentChallenge().week;
  check(
    await admin.from("games").insert(
      players.map((p, i) => ({
        id: randomUUID(),
        user_id: p.id,
        category: "modern-day",
        challenge_week: week,
        user_roster: [],
        cpu_roster: [],
        user_avg_rating: 80,
        cpu_avg_rating: 80,
        series_result: RESULTS[i][0],
        user_won: RESULTS[i][1],
      })),
    ),
    "games",
  );
  return players;
}

/** Ending state: today's leaderboard-alert claims among these players. */
async function claimed(players: TestPlayer[]): Promise<string[]> {
  const rows = check(
    await admin
      .from("email_sends")
      .select("user_id")
      .eq("kind", "leaderboard_alert")
      .eq("day", currentDay())
      .in(
        "user_id",
        players.map((p) => p.id),
      ),
    "email_sends",
  ) as { user_id: string }[];
  return rows.map((r) => r.user_id).sort();
}

const ids = (players: TestPlayer[]) => players.map((p) => p.id).sort();
const mailedTo = (calls: FakeCall[]) => calls.map((c) => c.body.to as string).sort();

/** Runs `action` in a week of the test's own, with email faked. */
const inOwnWeek = <T>(action: (calls: FakeCall[]) => Promise<T>) =>
  frozenAt(farOffInstant({ utcHour: 17 }), () =>
    withFakeService(MAIL_HOST, () => ({ id: randomUUID() }), RESEND, action),
  );

const alert = (player?: TestPlayer | null) => POST(post("/api/leaderboard-alert", {}, player));

// ── Happy path ────────────────────────────────────────────────────────────────

test("the leader's save emails ranks 4, 5 and 6 once each and records today's alert for them", async () => {
  await inOwnWeek(async (calls) => {
    const ranked = await leaderboard(7);
    const res = await alert(ranked[0]);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, sent: 3 });
    const told = ranked.slice(3, 6);
    assert.deepEqual(await claimed(ranked), ids(told));
    assert.deepEqual(mailedTo(calls), (await Promise.all(told.map((p) => emailOf(p.id)))).sort());
  });
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a player outside the top 5 sets off no alerts", async () => {
  await inOwnWeek(async (calls) => {
    const ranked = await leaderboard(6);
    assert.deepEqual(await (await alert(ranked[5])).json(), { ok: true, sent: 0 });
    assert.deepEqual([await claimed(ranked), calls.length], [[], 0]);
  });
});

test("the caller isn't alerted about themselves: rank 4's save emails only ranks 5 and 6", async () => {
  await inOwnWeek(async (calls) => {
    const ranked = await leaderboard(6);
    assert.deepEqual(await (await alert(ranked[3])).json(), { ok: true, sent: 2 });
    assert.deepEqual(await claimed(ranked), ids(ranked.slice(4, 6)));
    assert.equal(calls.length, 2);
  });
});

test("a player already alerted today isn't emailed again", async () => {
  await inOwnWeek(async (calls) => {
    const ranked = await leaderboard(6);
    check(
      await admin.from("email_sends").insert({ user_id: ranked[3].id, kind: "leaderboard_alert", day: currentDay() }),
      "earlier alert",
    );
    assert.deepEqual(await (await alert(ranked[0])).json(), { ok: true, sent: 2 });
    assert.deepEqual(mailedTo(calls), (await Promise.all(ranked.slice(4, 6).map((p) => emailOf(p.id)))).sort());
  });
});

test("a player who turned emails off isn't emailed", async () => {
  await inOwnWeek(async (calls) => {
    const ranked = await leaderboard(6);
    check(await admin.from("profiles").update({ email_notifications: false }).eq("id", ranked[4].id), "email setting");
    assert.deepEqual(await (await alert(ranked[0])).json(), { ok: true, sent: 2 });
    assert.ok(!mailedTo(calls).includes(await emailOf(ranked[4].id)));
  });
});

test("a player who hasn't played this week sets off no alerts", async () => {
  await inOwnWeek(async (calls) => {
    const ranked = await leaderboard(6);
    const outsider = await newSignedInPlayer();
    assert.deepEqual(await (await alert(outsider)).json(), { ok: true, sent: 0 });
    assert.deepEqual([await claimed(ranked), calls.length], [[], 0]);
  });
});

test("a signed-out visitor is refused (401)", async () => {
  assert.equal((await errorOf(await alert(null))).status, 401);
});
