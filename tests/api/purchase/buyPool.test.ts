/**
 * Action: a signed-in player buys a player pool with coins (POST /api/purchase,
 * { kind: "pool", id }). Runs against the local Supabase stack: real sign-in,
 * real database, the real route.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { POOL_CONDITIONS, getPoolCondition, getPoolCost } from "@/domain/progression/poolUnlocks";
import { errorOf, newSignedInPlayer, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { addGames } from "../../helpers/adminCronApi";

const { admin } = useLocalStack();
// Imported after useLocalStack(): the route's admin client reads the local stack's settings on first use.
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/purchase/route"));
});

/** A pool sold for coins with no wins needed, and one that needs wins first. */
const FOR_SALE = POOL_CONDITIONS.find((c) => getPoolCost(c.poolId) > 0 && !c.winsRequired && !c.checkWin)!.poolId;
const NEEDS_WINS = POOL_CONDITIONS.find((c) => getPoolCost(c.poolId) > 0 && (c.winsRequired ?? 0) > 0)!.poolId;
const PRICE = getPoolCost(FOR_SALE);

/** Starting state: a signed-in player with `coins` and the pools they already own. */
async function playerWith(coins: number, owned: string[] = []): Promise<TestPlayer> {
  const player = await newSignedInPlayer();
  const { error } = await admin.from("profiles").update({ coins, purchased_pools: owned }).eq("id", player.id);
  if (error) throw new Error(error.message);
  return player;
}

/** Ending state: what the database holds for the player. */
async function wallet(player: TestPlayer) {
  const { data, error } = await admin.from("profiles").select("coins, purchased_pools").eq("id", player.id).single();
  if (error) throw new Error(error.message);
  return { coins: data.coins as number, pools: data.purchased_pools as string[] };
}

const buy = (body: unknown, player?: TestPlayer | null) => POST(post("/api/purchase", body, player));

// ── Happy path ────────────────────────────────────────────────────────────────

test("a player who can afford a pool buys it: it's theirs and its price is taken once", async () => {
  const player = await playerWith(PRICE + 50);
  const res = await buy({ kind: "pool", id: FOR_SALE }, player);
  assert.equal(res.status, 200);
  assert.deepEqual(await wallet(player), { coins: 50, pools: [FOR_SALE] });
});

test("a player with exactly the price can buy it and is left with nothing", async () => {
  const player = await playerWith(PRICE);
  assert.equal((await buy({ kind: "pool", id: FOR_SALE }, player)).status, 200);
  assert.deepEqual(await wallet(player), { coins: 0, pools: [FOR_SALE] });
});

// ── Sad path: valid request, not allowed ──────────────────────────────────────

test("a player one coin short is refused (402) and keeps their coins", async () => {
  const player = await playerWith(PRICE - 1);
  assert.deepEqual(await errorOf(await buy({ kind: "pool", id: FOR_SALE }, player)), {
    status: 402,
    error: "Not enough coins",
  });
  assert.deepEqual(await wallet(player), { coins: PRICE - 1, pools: [] });
});

test("a pool that still needs wins can't be bought (403), however many coins the player has", async () => {
  const player = await playerWith(1_000_000);
  assert.equal((await errorOf(await buy({ kind: "pool", id: NEEDS_WINS }, player))).status, 403);
  assert.deepEqual(await wallet(player), { coins: 1_000_000, pools: [] });
});

test("a pool still locked behind wins can't be bought (403) after playing it from a shared link: games in it aren't wins", async () => {
  const player = await playerWith(1_000_000);
  // What playing a shared link (/draft?category=<pool>&try=1) leaves behind: games in the pool, here as many as it
  // needs wins, all lost.
  await addGames(
    Array.from({ length: getPoolCondition(NEEDS_WINS)!.winsRequired! }, (_, i) => ({
      user_id: player.id,
      mode: "cpu",
      category: NEEDS_WINS,
      user_won: false,
      played_at: new Date(Date.UTC(2011, 6, 1 + i, 12)).toISOString(),
    })),
  );
  assert.deepEqual(await errorOf(await buy({ kind: "pool", id: NEEDS_WINS }, player)), {
    status: 403,
    error: "That pool is still locked.",
  });
  assert.deepEqual(await wallet(player), { coins: 1_000_000, pools: [] });
});

test("buying a pool the player already owns charges nothing", async () => {
  const player = await playerWith(PRICE + 50, [FOR_SALE]);
  assert.equal((await buy({ kind: "pool", id: FOR_SALE }, player)).status, 200);
  assert.deepEqual(await wallet(player), { coins: PRICE + 50, pools: [FOR_SALE] });
});

test("a signed-out visitor can't buy (401)", async () => {
  assert.equal((await errorOf(await buy({ kind: "pool", id: FOR_SALE }, null))).status, 401);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a request with no pool id, a non-text id, or a body that isn't JSON is refused (400) and charges nothing", async () => {
  const player = await playerWith(PRICE + 50);
  for (const body of [{ kind: "pool" }, { kind: "pool", id: 5 }, "not json", { kind: "spaceship", id: FOR_SALE }]) {
    assert.equal((await errorOf(await buy(body, player))).status, 400, JSON.stringify(body));
  }
  assert.deepEqual(await wallet(player), { coins: PRICE + 50, pools: [] });
});

test("an unknown or free pool id is refused (400)", async () => {
  const player = await playerWith(PRICE + 50);
  for (const id of ["no-such-pool", "modern-day"]) {
    assert.equal((await errorOf(await buy({ kind: "pool", id }, player))).status, 400, id);
  }
  assert.deepEqual(await wallet(player), { coins: PRICE + 50, pools: [] });
});

test("a price sent by the browser is ignored: the server charges the pool's own price", async () => {
  const player = await playerWith(PRICE + 50);
  assert.equal((await buy({ kind: "pool", id: FOR_SALE, cost: 0, price: 1 }, player)).status, 200);
  assert.deepEqual(await wallet(player), { coins: 50, pools: [FOR_SALE] });
});
