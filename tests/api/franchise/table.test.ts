/**
 * Action: the home page's Franchise power rankings
 * (GET /api/franchise?view=table): every team this month and its score
 * (roster plus facilities from money left), best first, cached at the edge
 * for a minute. Runs against the local Supabase stack.
 *
 * Sad path: n/a, a public read-only table (approved public list).
 * Invalid input: n/a, takes no input (the month comes from the clock).
 *
 * Shared state: the month comes from the clock. Each test freezes the clock
 * (Date only) in a month of its own far in the future (`farOffInstant`), so
 * every team in that month's table is the test's own.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { franchiseMoney, franchiseMonth, franchisePlayer, franchiseScore } from "@/domain/modes/franchise";
import type { Player } from "@/domain/types";
import { newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { FRANCHISE_STARS, insertTeam } from "../../helpers/economyApi";
import { check, farOffInstant, frozenAt, getReq } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/franchise/route"));
});

const line = (playerId: number) => ({ player_id: playerId, paid: 10, at: "2200-01-01T00:00:00Z" });
const STARS = FRANCHISE_STARS.slice(0, 5).map((p) => p.id);
const players = (ids: number[]) => ids.map((id) => franchisePlayer(id) as Player);
const table = () => GET(getReq("/api/franchise?view=table"));

// ── Happy path ────────────────────────────────────────────────────────────────

test("every team this month is ranked by its score, best first, and the table is cached for a minute", async () => {
  const [star, middling, empty] = await Promise.all([newSignedInPlayer(), newSignedInPlayer(), newSignedInPlayer()]);
  const at = farOffInstant();
  const month = franchiseMonth(at);
  // Stored worst first, so the order that comes back is the route's own.
  await insertTeam(month, empty.id, { joined_day: 9, roster: [], spent: 0 });
  await insertTeam(month, middling.id, { joined_day: 0, roster: [line(STARS[0])], spent: 45 });
  await insertTeam(month, star.id, { joined_day: 0, roster: STARS.map(line), spent: 50 });
  // The middling GM showed up on three days: 25 left (a Performance Lab), not 5 (a Practice Gym).
  check(
    await admin.from("franchise_checkins").insert([0, 1, 2].map((day) => ({ month, user_id: middling.id, day }))),
    "checkins",
  );
  await frozenAt(at, async () => {
    const res = await table();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "public, s-maxage=60, stale-while-revalidate=300");
    const expected = [
      { id: star.id, score: franchiseScore(players(STARS), franchiseMoney(0, 1, 50), month) },
      { id: middling.id, score: franchiseScore(players([STARS[0]]), franchiseMoney(0, 3, 45), month) },
      { id: empty.id, score: franchiseScore([], franchiseMoney(9, 1, 0), month) },
    ];
    assert.ok(expected[0].score > expected[1].score && expected[1].score > expected[2].score, "fixture order");
    const got = (await res.json()).table as { id: string; score: number; name?: unknown }[];
    assert.deepEqual(
      got.map(({ id, score }) => ({ id, score })),
      expected,
    );
    // The top teams come with their GM's name, for the home card's rankings.
    assert.ok(
      got.every((t) => typeof t.name === "string" && t.name.length > 0),
      "named",
    );
  });
});

test("a month nobody has joined yet gives an empty table", async () => {
  await frozenAt(farOffInstant(), async () => {
    const res = await table();
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { table: [] });
  });
});
