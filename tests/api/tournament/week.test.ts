/**
 * Action: anyone opens the weekly tournament (GET /api/tournament): this
 * week's tournament (made on the first visit, with six CPU entries), its
 * player pool (40 players, the same all week) and last week's tournament.
 * Runs against the local Supabase stack.
 *
 * Sad path: n/a, open to visitors by decision (KNOWN_GAPS, Phase 5.6: it's
 * public and writes; violations.md "GET /api/tournament is public and writes").
 * Invalid input: n/a, takes no input (the week comes from the clock).
 *
 * Shared state: the week comes from the clock. Each test freezes the clock
 * (Date only) at midday Eastern in a week of its own far in the future
 * (`farOffInstant`), so the week's tournament row is the test's own.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { getPool } from "@/domain/players/pools";
import { useLocalStack } from "../../helpers/localSupabase";
import { check, farOffInstant, frozenAt, getReq } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let GET: () => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/tournament/route"));
});

const WEEK_MS = 7 * 86_400_000;

interface Entry {
  user_id: string;
  is_cpu?: boolean;
  bids: { playerId: number; amount: number }[];
}

const open = async (at: Date) =>
  frozenAt(at, async () => {
    const res = await GET();
    return { status: res.status, json: await res.json() };
  });

async function tournamentRows(week: string) {
  return check(
    await admin.from("daily_tournaments").select("id, pool_id, status, entries").eq("date", week),
    "tournament",
  ) as { id: string; pool_id: string; status: string; entries: Entry[] }[];
}

// ── Happy path ────────────────────────────────────────────────────────────────

test("the first visit of a week makes its tournament: open, six CPU entries, and the week's 40-player pool", async () => {
  // Mid-year, so the week isn't the first of its year.
  const { status, json } = await open(farOffInstant({ month: 6 }));
  assert.equal(status, 200);
  assert.match(json.week, /^\d{4}-W\d{2}$/);
  const rows = await tournamentRows(json.week);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.deepEqual([row.id, row.status, row.pool_id], [json.tournament.id, "open", json.pool.id]);
  assert.equal(row.entries.length, 6);
  assert.ok(
    row.entries.every((e) => e.is_cpu && e.user_id.startsWith("cpu-")),
    "all six are CPUs",
  );
  const poolIds = new Set(getPool(json.pool.id).map((p) => p.id));
  assert.equal(json.players.length, Math.min(40, poolIds.size));
  assert.equal(new Set(json.players.map((p: { id: number }) => p.id)).size, json.players.length, "no repeats");
  assert.ok(
    json.players.every((p: { id: number }) => poolIds.has(p.id)),
    "every player is from the week's pool",
  );
  const shown = new Set(json.players.map((p: { id: number }) => p.id));
  assert.ok(
    row.entries.every((e) => e.bids.every((b) => shown.has(b.playerId))),
    "CPUs bid only on the week's players",
  );
  assert.equal(json.previous, null);
});

test("a later visit the same week gets the same tournament and the same players; no second tournament is made", async () => {
  const at = farOffInstant({ month: 6 });
  const first = await open(at);
  const again = await open(new Date(at.getTime() + 3_600_000));
  assert.equal(again.json.week, first.json.week);
  assert.equal(again.json.tournament.id, first.json.tournament.id);
  // The same players by id (which version of each is shown is the todo test below).
  const idsOf = (players: { id: number }[]) => players.map((p) => p.id);
  assert.deepEqual(idsOf(again.json.players), idsOf(first.json.players));
  assert.equal((await tournamentRows(first.json.week)).length, 1);
});

test("last week's tournament comes back as the previous one", async () => {
  const at = farOffInstant({ month: 6 });
  const lastWeek = await open(new Date(at.getTime() - WEEK_MS));
  const { json } = await open(at);
  assert.notEqual(json.tournament.id, lastWeek.json.tournament.id);
  assert.equal(json.previous?.id, lastWeek.json.tournament.id);
});

test(
  "in the first week of a year, the previous tournament isn't this week's own",
  { todo: "violations.md: tournament week 1's previous is itself" },
  async () => {
    // 1 January, midday Eastern: week 01.
    const { json } = await open(farOffInstant({ month: 1, day: 1 }));
    assert.match(json.week, /-W01$/);
    assert.notEqual(json.previous?.id, json.tournament.id);
  },
);

test(
  "every visit in a week shows each player the same way (same version, rating and era)",
  { todo: "violations.md: tournament players change version between visits" },
  async () => {
    // 12 September 2150, a year the random weeks above never use: week 37's pool (2020s Stars) has four
    // players with more than one version among its 40, so a fresh pick per visit shows within four visits.
    const at = new Date(Date.UTC(2150, 8, 12, 17));
    const first = await open(at);
    for (let hour = 1; hour <= 3; hour++) {
      const later = await open(new Date(at.getTime() + hour * 3_600_000));
      assert.deepEqual(later.json.players, first.json.players, `visit ${hour + 1}`);
    }
  },
);
