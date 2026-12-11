/**
 * Action: anyone opens Franchise of the Month's front page (GET /api/franchise,
 * no view): this month's board (tidied and refilled), the league table and
 * the finished months. Early in a month the first visitor also finishes last
 * month: final standings, the playoffs, the champion and the playoff prizes.
 * Runs against the local Supabase stack.
 *
 * Sad path: n/a, a public read (approved public list); nothing is refused.
 *
 * Shared state: the month comes from the clock. Each test freezes the clock
 * (Date only) on the 15th of a month of its own far in the future
 * (`farOffInstant`), so that month's board and league, and last month's
 * teams and results, are all the test's own rows.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import {
  BOARD_PLAYERS,
  BOARD_SIZE,
  LOT_MIN_RATING,
  franchisePlayers,
  tierOf,
  daysInMonth,
  franchiseMonth,
  franchisePlayer,
  monthEnd,
  previousMonth,
  type BracketSeries,
  type FinalStanding,
} from "@/domain/modes/franchise";
import { COINS } from "@/domain/progression/coins";
import { newSignedInPlayer, useLocalStack } from "../../helpers/localSupabase";
import { FRANCHISE_STARS, awardsOf, insertTeam, profileOf } from "../../helpers/economyApi";
import { check, farOffInstant, frozenAt, getReq } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let GET: (request: Request) => Promise<Response>;
before(async () => {
  ({ GET } = await import("@/app/api/franchise/route"));
});

/** The 15th, 1 PM Eastern-ish: day 14 (0 is the 1st). */
const midMonth = () => farOffInstant({ day: 15, utcHour: 17 });
/** A roster line for a real player. */
const line = (playerId: number) => ({ player_id: playerId, paid: 10, at: "2200-01-01T00:00:00Z" });
const STARS = FRANCHISE_STARS.slice(0, 5).map((p) => p.id);
const nameOf = async (id: string) => (await profileOf<{ display_name: string }>(id, "display_name")).display_name;

async function resultOf(month: string) {
  return check(
    await admin.from("franchise_results").select("standings, bracket, champion").eq("month", month).maybeSingle(),
    "result",
  ) as { standings: FinalStanding[]; bracket: BracketSeries[]; champion: string | null } | null;
}

// ── Happy path ────────────────────────────────────────────────────────────────

test("the front page shows this month, a full board (as stored) and the league with the GM's team in it", async () => {
  const gm = await newSignedInPlayer();
  const at = midMonth();
  const month = franchiseMonth(at);
  await insertTeam(month, gm.id, { joined_day: 2, roster: [line(STARS[0])], spent: 10 });
  await frozenAt(at, async () => {
    const res = await GET(getReq("/api/franchise"));
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.deepEqual(
      [json.month, json.day, json.days, json.endsAt],
      [month, 15, daysInMonth(month), monthEnd(month).toISOString()],
    );
    const stored = check(
      await admin
        .from("franchise_lots")
        .select("id, slot, tier")
        .eq("month", month)
        .is("claimed_by", null)
        .is("dropped_at", null)
        .order("slot"),
      "lots",
    ) as { id: string; slot: number; tier: string }[];
    assert.deepEqual(
      stored.map((l) => l.slot),
      Array.from({ length: BOARD_SIZE }, (_, slot) => slot),
      "every spot on the board is filled and stored",
    );
    assert.deepEqual(
      json.board.map((l: { id: string; slot: number; tier: string }) => ({ id: l.id, slot: l.slot, tier: l.tier })),
      stored,
    );
    assert.deepEqual(
      json.league.map((t: { userId: string; name: string; spent: number }) => [t.userId, t.name, t.spent]),
      [[gm.id, await nameOf(gm.id), 10]],
    );
  });
});

test("a lot whose player can't be found any more is taken off and its spot refilled: the board stays full", async () => {
  const at = midMonth();
  const month = franchiseMonth(at);
  // A real-player id that no pool has (a player since removed from the data).
  const gone = Array.from({ length: 1000 }, (_, i) => 89_999 - i).find((id) => !franchisePlayer(id))!;
  const slot = 3;
  const lost = check(
    await admin
      .from("franchise_lots")
      .insert({
        month,
        slot,
        tier: tierOf(LOT_MIN_RATING),
        player_id: gone,
        start_price: 10,
        listed_at: at.toISOString(),
      })
      .select("id")
      .single(),
    "lot",
  ) as { id: string };
  await frozenAt(at, async () => {
    const json = await (await GET(getReq("/api/franchise"))).json();
    assert.deepEqual(
      json.board.map((l: { slot: number }) => l.slot),
      Array.from({ length: BOARD_SIZE }, (_, i) => i),
      "all ten spots are shown",
    );
    assert.notEqual(json.board[slot].id, lost.id);
  });
  const row = check(await admin.from("franchise_lots").select("dropped_at").eq("id", lost.id).single(), "lost lot") as {
    dropped_at: string | null;
  };
  assert.notEqual(row.dropped_at, null, "the lost lot is dropped");
});

/** The month's open lots as stored, by spot. */
async function openLotsOf(month: string) {
  return check(
    await admin
      .from("franchise_lots")
      .select("id, slot, coach, player_id")
      .eq("month", month)
      .is("claimed_by", null)
      .is("dropped_at", null)
      .order("slot"),
    "lots",
  ) as { id: string; slot: number; coach: string | null; player_id: number | null }[];
}

test("a new month's board has one head coach and the rest players", async () => {
  const at = midMonth();
  const month = franchiseMonth(at);
  await frozenAt(at, async () => {
    assert.equal((await GET(getReq("/api/franchise"))).status, 200);
  });
  const lots = await openLotsOf(month);
  assert.equal(lots.filter((l) => l.coach).length, 1, "one coach");
  assert.equal(lots.filter((l) => l.player_id !== null).length, BOARD_PLAYERS, "the rest players");
});

test("a board of players with no coach takes one in a spot past them, and the next player to leave isn't replaced", async () => {
  const at = midMonth();
  const month = franchiseMonth(at);
  const ids = Array.from(
    new Set(
      franchisePlayers()
        .filter((p) => p.rating >= LOT_MIN_RATING)
        .map((p) => p.id),
    ),
  ).slice(0, BOARD_SIZE);
  check(
    await admin.from("franchise_lots").insert(
      ids.map((player_id, slot) => ({
        month,
        slot,
        tier: tierOf(LOT_MIN_RATING),
        player_id,
        start_price: 10,
        listed_at: at.toISOString(),
      })),
    ),
    "a board of players",
  );
  await frozenAt(at, async () => {
    assert.equal((await GET(getReq("/api/franchise"))).status, 200);
  });
  const before = await openLotsOf(month);
  assert.deepEqual(
    before.filter((l) => l.coach).map((l) => l.slot),
    [BOARD_SIZE],
    "the coach is listed in the spot after the players'",
  );
  assert.equal(before.filter((l) => l.player_id !== null).length, BOARD_SIZE, "no player is taken off for him");
  // Listed at the database's clock, not the test's frozen one: list him "now" so he doesn't count as gone.
  const coachLot = before.find((l) => l.coach)!;
  check(
    await admin.from("franchise_lots").update({ listed_at: at.toISOString() }).eq("id", coachLot.id),
    "list the coach now",
  );
  const leaving = before.find((l) => l.slot === 4)!;
  check(await admin.from("franchise_lots").update({ dropped_at: at.toISOString() }).eq("id", leaving.id), "drop");
  await frozenAt(at, async () => {
    const json = await (await GET(getReq("/api/franchise"))).json();
    assert.equal(json.board.length, BOARD_SIZE, "a coach and the other players");
  });
  const after = await openLotsOf(month);
  assert.ok(!after.some((l) => l.slot === 4), "spot 4 stays empty");
  assert.equal(after.filter((l) => l.player_id !== null).length, BOARD_PLAYERS);
  assert.deepEqual(
    after.filter((l) => l.coach).map((l) => l.id),
    [coachLot.id],
    "the same coach is still up",
  );
});

test("the first visit in a new month finishes last month: standings, a final, a champion and the playoff prizes", async () => {
  const [strong, weak] = await Promise.all([newSignedInPlayer("Strong"), newSignedInPlayer("Weak")]);
  const at = midMonth();
  const last = previousMonth(franchiseMonth(at));
  await insertTeam(last, strong.id, { roster: STARS.map(line), spent: 50 });
  await insertTeam(last, weak.id, { roster: [], spent: 0 });
  await frozenAt(at, async () => {
    assert.equal((await GET(getReq("/api/franchise"))).status, 200);
  });
  const result = await resultOf(last);
  assert.ok(result, "last month has a result");
  assert.deepEqual(
    result.standings.map((s) => [s.rank, s.userId, s.name]),
    [
      [1, strong.id, "Strong"],
      [2, weak.id, "Weak"],
    ],
  );
  assert.equal(result.bracket.length, 1, "two teams play one final");
  const [final] = result.bracket;
  assert.deepEqual([final.round, final.a, final.b, final.winner], [1, strong.id, weak.id, result.champion]);
  const loser = result.champion === strong.id ? weak.id : strong.id;
  assert.deepEqual(await awardsOf(result.champion!), [
    { source: "franchise", ref: last, amount: COINS.FRANCHISE_CHAMPION },
  ]);
  assert.deepEqual(await awardsOf(loser), [{ source: "franchise", ref: last, amount: COINS.FRANCHISE_FINALIST }]);
  const coins = async (id: string) => (await profileOf<{ coins: number }>(id, "coins")).coins;
  assert.deepEqual(
    [await coins(result.champion!), await coins(loser)],
    [200 + COINS.FRANCHISE_CHAMPION, 200 + COINS.FRANCHISE_FINALIST],
  );
});

// ── Sad path: valid request, nothing more to do ──────────────────────────────

test("a month that's already finished isn't finished again: its result and its teams' coins stay as they were", async () => {
  const gm = await newSignedInPlayer();
  const at = midMonth();
  const last = previousMonth(franchiseMonth(at));
  await insertTeam(last, gm.id, { roster: STARS.map(line) });
  const earlier = { month: last, standings: [], bracket: [], champion: null };
  check(await admin.from("franchise_results").insert(earlier), "result");
  await frozenAt(at, async () => {
    assert.equal((await GET(getReq("/api/franchise"))).status, 200);
  });
  assert.deepEqual(await resultOf(last), { standings: [], bracket: [], champion: null });
  assert.deepEqual(await awardsOf(gm.id), []);
  assert.equal((await profileOf<{ coins: number }>(gm.id, "coins")).coins, 200);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown view is read as the front page", async () => {
  const at = midMonth();
  const month = franchiseMonth(at);
  await frozenAt(at, async () => {
    const res = await GET(getReq("/api/franchise?view=nonsense"));
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.month, month);
    assert.equal(json.board.length, BOARD_SIZE);
    assert.deepEqual(json.league, []);
  });
});
