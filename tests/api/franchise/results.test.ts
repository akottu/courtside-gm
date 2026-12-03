/**
 * Action: anyone opens a finished Franchise month
 * (GET /api/franchise?view=results&month=YYYY-MM): its final standings, the
 * playoffs and the champion, cached at the edge for a day. Runs against the
 * local Supabase stack.
 *
 * Each test reads a month of its own (a random far-off year, `farOffInstant`),
 * whose result row, if any, the test wrote.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { franchiseMonth } from "@/domain/modes/franchise";
import { errorOf, newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { check, farOffInstant, getReq } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/franchise/route"));
});

const ownMonth = () => franchiseMonth(farOffInstant());
const results = (month: string) => GET(getReq(`/api/franchise?view=results&month=${encodeURIComponent(month)}`));

// ── Happy path ────────────────────────────────────────────────────────────────

test("a finished month's standings, playoffs and champion come back as stored, cached for a day", async () => {
  const [a, b] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  const month = ownMonth();
  const result = {
    month,
    standings: [
      { rank: 1, userId: a.id, name: "A", bot: false, score: 90 },
      { rank: 2, userId: b.id, name: "B", bot: false, score: 80 },
    ],
    bracket: [{ round: 1, a: a.id, b: b.id, winner: b.id, result: "4-3", games: [{ a: 100, b: 99 }] }],
    champion: b.id,
  };
  check(await admin.from("franchise_results").insert(result), "result");
  const res = await results(month);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { result });
  assert.equal(res.headers.get("cache-control"), "public, s-maxage=86400, stale-while-revalidate=604800");
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a month that hasn't finished is not found (404) and isn't cached", async () => {
  const res = await results(ownMonth());
  assert.equal(res.headers.get("cache-control"), null);
  assert.deepEqual(await errorOf(res), { status: 404, error: "That month hasn't finished." });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a missing or malformed month is refused (400)", async () => {
  const bad = ["", "2025-13", "2025-00", "2025-1", "25-01", "2025/01", "2025-01-01", "abcd-ef", "2025-01'--"];
  for (const month of bad) {
    assert.deepEqual(await errorOf(await results(month)), { status: 400, error: "Bad month." }, month);
  }
  assert.deepEqual(await errorOf(await GET(getReq("/api/franchise?view=results"))), {
    status: 400,
    error: "Bad month.",
  });
});
