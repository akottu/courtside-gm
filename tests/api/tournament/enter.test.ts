/**
 * Action: a signed-in player enters this week's tournament with sealed bids
 * (POST /api/tournament, { bids: [{ playerId, amount }] }). Their entry takes
 * a CPU's place (or replaces their earlier bids); only well-formed bids on
 * the week's pool are kept; when the eighth person enters, the tournament is
 * played out as a group draft. Runs against the local Supabase stack.
 *
 * Shared state: the week comes from the clock. Each test freezes the clock
 * (Date only) at midday Eastern in a week of its own far in the future
 * (`farOffInstant`), so the week's tournament row is the test's own. The
 * route doesn't return the week, so the row is found by the test's player in
 * its entries.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import { getPool } from "@/domain/players/pools";
import { STARTING_BUDGET } from "@/domain/types";
import { errorOf, newSignedInPlayer, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { check, farOffInstant, frozenAt, postReq, quickPlayer } from "../../helpers/siteApi";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/tournament/route"));
});

interface Bid {
  playerId: number;
  amount: number;
}
interface Entry {
  user_id: string;
  display_name: string;
  is_cpu?: boolean;
  bids: Bid[];
}
interface Tournament {
  id: string;
  date: string;
  pool_id: string;
  status: string;
  entries: Entry[];
  winner_id: string | null;
  group_match_id: string | null;
}

const enter = (body: unknown, player?: TestPlayer | null) => POST(postReq("/api/tournament", body, { player }));

/** Ending state: the tournament the player has an entry in (null if none). */
async function tournamentOf(player: TestPlayer): Promise<Tournament | null> {
  const rows = check(
    await admin
      .from("daily_tournaments")
      .select("id, date, pool_id, status, entries, winner_id, group_match_id")
      .contains("entries", JSON.stringify([{ user_id: player.id }])),
    "tournament",
  ) as Tournament[];
  assert.ok(rows.length <= 1, "the player is in one tournament at most");
  return rows[0] ?? null;
}

/** Runs `action` in a week of the test's own. */
const inOwnWeek = <T>(action: () => Promise<T>) => frozenAt(farOffInstant({ month: 6 }), action);

/** Starting state: `player` has entered this week's tournament (through the route); returns it. */
async function entered(player: TestPlayer): Promise<Tournament> {
  assert.equal((await enter({ bids: [] }, player)).status, 200);
  return (await tournamentOf(player))!;
}

const poolOf = (t: Tournament) => getPool(t.pool_id);
const entryOf = (t: Tournament, player: TestPlayer) => t.entries.find((e) => e.user_id === player.id);

// ── Happy path ────────────────────────────────────────────────────────────────

test("a first entry this week makes the tournament and takes a CPU's place, with the player's bids and name", async () => {
  const player = await newSignedInPlayer("Bidder");
  await inOwnWeek(async () => {
    const res = await enter({ bids: [] }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      message: "Bids locked in!",
      humanCount: 1,
      totalEntries: 6,
      status: "open",
    });
    const t = (await tournamentOf(player))!;
    assert.equal(t.status, "open");
    assert.deepEqual([t.entries.filter((e) => e.is_cpu).length, t.entries.filter((e) => !e.is_cpu).length], [5, 1]);
    const { display_name } = check(
      await admin.from("profiles").select("display_name").eq("id", player.id).single(),
      "profile",
    ) as { display_name: string };
    assert.deepEqual(
      { name: entryOf(t, player)?.display_name, bids: entryOf(t, player)?.bids },
      { name: display_name, bids: [] },
    );
  });
});

test("entering again replaces the player's bids: still one entry, no CPU dropped", async () => {
  const player = await newSignedInPlayer();
  await inOwnWeek(async () => {
    const before = await entered(player);
    const [a, b] = poolOf(before);
    const res = await enter(
      {
        bids: [
          { playerId: a.id, amount: 7 },
          { playerId: b.id, amount: 0 },
        ],
      },
      player,
    );
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).totalEntries, 6);
    const t = (await tournamentOf(player))!;
    assert.equal(t.entries.filter((e) => e.user_id === player.id).length, 1);
    assert.equal(t.entries.filter((e) => e.is_cpu).length, 5);
    assert.deepEqual(entryOf(t, player)?.bids, [
      { playerId: a.id, amount: 7 },
      { playerId: b.id, amount: 0 },
    ]);
  });
});

test("the eighth person's entry plays the tournament out: resolved, a human champion, and a finished group draft", async () => {
  const people = await Promise.all(Array.from({ length: 8 }, () => quickPlayer()));
  const [first, last] = [people[0], people[7]];
  await inOwnWeek(async () => {
    const t = await entered(first);
    const pool = poolOf(t);
    // Seven people in, no CPUs left: each bids on a few players of the week's pool.
    const bidsFor = (i: number): Bid[] => [0, 1, 2, 3, 4].map((k) => ({ playerId: pool[i * 5 + k].id, amount: 5 }));
    const seven = people.slice(0, 7).map((p, i) => ({
      user_id: p.id,
      display_name: `GM ${i + 1}`,
      avatar_url: null,
      bids: bidsFor(i),
      joined_at: new Date().toISOString(),
    }));
    check(await admin.from("daily_tournaments").update({ entries: seven }).eq("id", t.id), "entries");

    const res = await enter({ bids: bidsFor(7) }, last);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      message: "Bids locked in!",
      humanCount: 8,
      totalEntries: 8,
      status: "resolved",
    });
    const done = (await tournamentOf(last))!;
    assert.equal(done.status, "resolved");
    assert.ok(
      people.some((p) => p.id === done.winner_id),
      "the champion is one of the eight",
    );
    assert.ok(done.group_match_id, "the draft is saved as a group match");
    const group = check(
      await admin.from("group_matches").select("status, format, size").eq("id", done.group_match_id!).single(),
      "group",
    );
    assert.deepEqual(group, { status: "done", format: "sealed", size: 8 });
  });
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a tournament that's already closed can't be entered (400) and its entries don't change", async () => {
  const [host, late] = await Promise.all([newSignedInPlayer(), newSignedInPlayer()]);
  await inOwnWeek(async () => {
    const t = await entered(host);
    for (const status of ["full", "resolved"]) {
      check(await admin.from("daily_tournaments").update({ status }).eq("id", t.id), "status");
      assert.deepEqual(
        await errorOf(await enter({ bids: [] }, late)),
        { status: 400, error: "Tournament is closed" },
        status,
      );
    }
    const after = (await tournamentOf(host))!;
    assert.deepEqual(after.entries, t.entries);
    assert.equal(await tournamentOf(late), null);
  });
});

test("a signed-out visitor or an expired token can't enter (401)", async () => {
  assert.deepEqual(await errorOf(await enter({ bids: [] }, null)), { status: 401, error: "Sign in to enter" });
  const stale = { id: "00000000-0000-0000-0000-000000000000", token: "not-a-token" };
  assert.deepEqual(await errorOf(await enter({ bids: [] }, stale)), { status: 401, error: "Session expired" });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a body that isn't JSON, or without a list of bids, is refused (400) and the player isn't entered", async () => {
  const player = await newSignedInPlayer();
  await inOwnWeek(async () => {
    assert.deepEqual(await errorOf(await enter("{bids:", player)), { status: 400, error: "Bad request" });
    for (const body of [{}, { bids: "all" }, { bids: { playerId: 1, amount: 1 } }, { bids: null }, null]) {
      assert.deepEqual(
        await errorOf(await enter(body, player)),
        { status: 400, error: "Bids required" },
        JSON.stringify(body),
      );
    }
    assert.equal(await tournamentOf(player), null);
  });
});

test("only well-formed bids on the week's players are kept: other players, repeats, odd amounts and junk are dropped", async () => {
  const player = await newSignedInPlayer();
  await inOwnWeek(async () => {
    const t = await entered(player);
    const pool = poolOf(t);
    const inPool = new Set(pool.map((p) => p.id));
    const outsider = (playersData as { id: number }[]).find((p) => !inPool.has(p.id))!;
    const [a, b, c] = pool;
    const bids = [
      { playerId: a.id, amount: 10 },
      { playerId: a.id, amount: 3 }, // a repeat
      { playerId: outsider.id, amount: 5 }, // not in the week's pool
      { playerId: b.id, amount: 2.5 }, // not whole dollars
      { playerId: b.id, amount: -1 },
      { playerId: b.id, amount: STARTING_BUDGET + 1 },
      { playerId: String(b.id), amount: 4 },
      { playerId: c.id, amount: "4" },
      null,
      "bid",
      { playerId: c.id, amount: STARTING_BUDGET },
    ];
    assert.equal((await enter({ bids }, player)).status, 200);
    assert.deepEqual(entryOf((await tournamentOf(player))!, player)?.bids, [
      { playerId: a.id, amount: 10 },
      { playerId: c.id, amount: STARTING_BUDGET },
    ]);
  });
});
