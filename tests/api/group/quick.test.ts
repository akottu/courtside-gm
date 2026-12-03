/**
 * Action: Quick Match for a group (POST /api/group, { op: "quick", size,
 * format?, category? }): join the oldest open public group someone else made
 * with that size and format (and pool, if one is named), or else open a
 * public one. Runs against the local Supabase stack: real sign-in, real
 * database, the real route.
 *
 * Opening one is broken since Playoff Run became CPU-only: Quick Match opens
 * a group with no mode, which create now refuses (400, "Group games are The
 * Cut and Sealed List."). Those tests are `todo` (violations.md: Group Quick
 * Match can't open a group); their players have both group modes open, so only
 * that stands in the way.
 *
 * Isolation: the route joins any matching public group, whoever made it.
 * These tests use sizes and formats no other test file makes public groups
 * with (size 7, or 6 in rounds), run one at a time, date the groups they make
 * before any other matching group could be (still inside the route's
 * window), and cancel every group they made, or that the route opened for
 * their player, when they end.
 */
import { after, afterEach, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { getPool } from "@/domain/players/pools";
import { POOL_CONDITIONS, getPoolCost } from "@/domain/progression/poolUnlocks";
import { ASYNC_LOBBY_MS, LIVE_LOBBY_MS } from "@/domain/pvp/pvp";
import { DEFAULT_POOL, ROSTER_SIZE } from "@/domain/types";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { groupRow, groupsHostedBy, groupWith, guestJoins, guestPost, membersOf } from "../../helpers/groupApi";
import { openModes } from "../../helpers/modes";

const { admin } = useLocalStack();
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/group/route"));
});

const quick = (body: Record<string, unknown>, player: TestPlayer | null) =>
  POST(post("/api/group", { op: "quick", ...body }, player));

/** A pool sold for coins that needs no wins: locked for a new player until bought (as create.test.ts uses). */
const LOCKED = POOL_CONDITIONS.find((c) => getPoolCost(c.poolId) > 0 && !c.winsRequired && !c.checkWin)!.poolId;
/** A pool for groups someone else opened (joining needs no unlock). */
const BIG_POOL = "all-decades";

/** Players whose open groups are cancelled when each test ends (and again when the file ends). */
const players: string[] = [];
async function cancelTheirGroups() {
  const ids = (await Promise.all(players.map(groupsHostedBy))).flat().map((g) => g.id);
  if (ids.length) await admin.from("group_matches").update({ status: "cancelled" }).in("id", ids);
}
afterEach(cancelTheirGroups);
after(cancelTheirGroups);

/** A new signed-in player with both group modes open (bought), whose open groups are cancelled at the end. */
async function quickPlayer() {
  const player = await newSignedInPlayer();
  players.push(player.id);
  await openModes(player.id, "sealed-list", "group-gauntlet");
  return player;
}

/**
 * Starting state: an open public group someone else made, `age` ms ago
 * (default: just inside the async window, so before any other open group).
 */
async function openGroup(opts: {
  size: number;
  format: "sealed" | "rounds" | "live";
  category?: string;
  age?: number;
}) {
  const group = await groupWith({
    size: opts.size,
    format: opts.format,
    visibility: "public",
    category: (opts.category ?? DEFAULT_POOL) as typeof DEFAULT_POOL,
  });
  players.push(group.host.id);
  const age = opts.age ?? ASYNC_LOBBY_MS - 60_000;
  const res = await admin
    .from("group_matches")
    .update({ created_at: new Date(Date.now() - age).toISOString() })
    .eq("id", group.id);
  assert.equal(res.error, null);
  return group;
}

const memberIds = async (id: string) => (await membersOf(id)).map((m) => m.user_id);

// One at a time: they compete for the same open groups.
describe("quick", { concurrency: false }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player is put in the oldest open public group with that size, format and pool", async () => {
    const [open, newer, player] = await Promise.all([
      openGroup({ size: 6, format: "rounds", category: BIG_POOL }),
      openGroup({ size: 6, format: "rounds", category: BIG_POOL, age: 3600_000 }),
      quickPlayer(),
    ]);
    const res = await quick({ size: 6, format: "rounds", category: BIG_POOL }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { id: open.id, joined: true });
    assert.deepEqual(await memberIds(open.id), [open.host.id, player.id]);
    assert.deepEqual(await memberIds(newer.id), [newer.host.id]);
    assert.deepEqual(await groupsHostedBy(player.id), [], "no group of their own");
  });

  test(
    "with no open group to join, the player opens a public one in that pool, seated in it",
    { todo: "violations.md: Group Quick Match can't open a group" },
    async () => {
      const player = await quickPlayer();
      const res = await quick({ size: 7, format: "live", category: DEFAULT_POOL }, player);
      assert.equal(res.status, 200);
      const json = (await res.json()) as { id: string; code: string };
      assert.deepEqual(json, { id: json.id, code: json.code, hostPlays: true, joined: false });
      const row = await groupRow(json.id);
      assert.deepEqual(
        [row.host_id, row.visibility, row.format, row.pace, row.size, row.category, row.status],
        [player.id, "public", "live", "live", 7, DEFAULT_POOL, "waiting"],
      );
      assert.deepEqual(await memberIds(json.id), [player.id]);
    },
  );

  test(
    "with no pool named, the group opened is in a pool big enough for that many GMs",
    { todo: "violations.md: Group Quick Match can't open a group" },
    async () => {
      const player = await quickPlayer();
      const res = await quick({ size: 7, format: "live" }, player);
      const { id, joined } = (await res.json()) as { id: string; joined: boolean };
      assert.equal(joined, false);
      const row = await groupRow(id);
      assert.ok(getPool(row.category as typeof DEFAULT_POOL).length >= 7 * ROSTER_SIZE, String(row.category));
      assert.equal(row.visibility, "public");
    },
  );

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test(
    "a player isn't put in their own open group: they get a new one",
    { todo: "violations.md: Group Quick Match can't open a group" },
    async () => {
      const player = await quickPlayer();
      const own = await groupWith({ size: 7, format: "live", visibility: "public" });
      await admin.from("group_matches").update({ host_id: player.id }).eq("id", own.id);
      const { id, joined } = (await (
        await quick({ size: 7, format: "live", category: DEFAULT_POOL }, player)
      ).json()) as {
        id: string;
        joined: boolean;
      };
      assert.notEqual(id, own.id);
      assert.equal(joined, false);
      assert.deepEqual(await memberIds(own.id), [own.host.id]);
    },
  );

  test("a live group open longer than the live lobby window isn't joined: the player opens a new one", async () => {
    const [stale, player] = await Promise.all([
      openGroup({ size: 7, format: "live", age: LIVE_LOBBY_MS + 60_000 }),
      quickPlayer(),
    ]);
    const { id } = (await (await quick({ size: 7, format: "live", category: DEFAULT_POOL }, player)).json()) as {
      id: string;
    };
    assert.notEqual(id, stale.id);
    assert.deepEqual(await memberIds(stale.id), [stale.host.id]);
  });

  test("a group with another size, format or pool isn't joined", async () => {
    // In a pool no other file opens groups in, and a minute old (inside the live window too), so each
    // quick match below differs from it in exactly one way. Not joining it, each would open its own
    // (refused for now: see the todo tests).
    const [other, player] = await Promise.all([
      openGroup({ size: 6, format: "rounds", category: BIG_POOL, age: 60_000 }),
      quickPlayer(),
    ]);
    for (const body of [
      { size: 7, format: "rounds", category: BIG_POOL },
      { size: 6, format: "live", category: BIG_POOL },
      { size: 6, format: "rounds", category: DEFAULT_POOL },
    ]) {
      const json = (await (await quick(body, player)).json()) as { id?: string };
      assert.notEqual(json.id, other.id, JSON.stringify(body));
    }
    assert.deepEqual(await memberIds(other.id), [other.host.id]);
  });
});

// These are refused before they could join or open anything, so they run side by side.
describe("quick, refused", { concurrency: true }, () => {
  test(
    "a pool the player hasn't unlocked is refused (403) when they'd open the group",
    { todo: "violations.md: Group Quick Match can't open a group" },
    async () => {
      const player = await quickPlayer();
      assert.deepEqual(await errorOf(await quick({ size: 7, format: "live", category: LOCKED }, player)), {
        status: 403,
        error: "You haven't unlocked that pool yet.",
      });
      assert.deepEqual(await groupsHostedBy(player.id), []);
    },
  );

  test("a guest can't Quick Match (403) and opens nothing", async () => {
    const lobby = await groupWith({ size: 4 });
    const guest = await guestJoins(lobby.id);
    const res = await POST(guestPost({ op: "quick", size: 7, format: "live" }, guest));
    assert.deepEqual(await errorOf(res), {
      status: 403,
      error: "Guests can't do that. Sign in to create or manage games.",
    });
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("a pool that doesn't exist is refused (400) and nothing is opened", async () => {
    const player = await quickPlayer();
    for (const category of ["no-such-pool", 5]) {
      assert.deepEqual(
        await errorOf(await quick({ size: 7, format: "live", category }, player)),
        { status: 400, error: "Unknown game type." },
        String(category),
      );
    }
    assert.deepEqual(await groupsHostedBy(player.id), []);
  });

  test(
    "a size the pool can't seat is refused (400) and nothing is opened",
    { todo: "violations.md: Group Quick Match can't open a group" },
    async () => {
      const player = await quickPlayer();
      for (const size of [1, 9, 2.5, "four", null]) {
        assert.deepEqual(
          await errorOf(await quick({ size, format: "live", category: DEFAULT_POOL }, player)),
          { status: 400, error: "This pool supports 2 to 8 GMs." },
          String(size),
        );
      }
      assert.deepEqual(await groupsHostedBy(player.id), []);
    },
  );

  test(
    "with no pool named, a size no pool can seat is refused (400) with the sizes that can be played",
    { todo: "violations.md: Quick Match with a size no pool can seat says 'This pool supports 2 to 0 GMs.'" },
    async () => {
      const player = await quickPlayer();
      assert.deepEqual(await errorOf(await quick({ size: 99, format: "live" }, player)), {
        status: 400,
        error: "This pool supports 2 to 8 GMs.",
      });
    },
  );
});
