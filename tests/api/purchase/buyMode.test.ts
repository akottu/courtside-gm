/**
 * Action: a signed-in player buys a locked mode with coins (POST /api/purchase,
 * { kind: "mode", id }): the mode's price (src/domain/progression/modeUnlocks.ts)
 * comes off their coins and "mode:<id>" is added to profiles.purchased_cosmetics.
 * A mode is for sale once the player has played MODE_UNLOCK_GAMES games of the
 * one before it; one not on sale yet, or already open, can't be bought. Runs
 * against the local Supabase stack: real sign-in, real database, the real route.
 *
 * The balance race (compare-and-swap, 409 after three tries) is the shared
 * buyItem, tested through cosmetics: tests/api/purchase/buyCosmetic.test.ts.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { MODE_UNLOCK_GAMES, modeItem, modeUnlock } from "@/domain/progression/modeUnlocks";
import { errorOf, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { playerWithProfile, profileOf } from "../../helpers/economyApi";
import { addGames } from "../../helpers/adminCronApi";

useLocalStack();
// Imported after useLocalStack(): the route's admin client reads the local stack's settings on first use.
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/purchase/route"));
});

const BLACKTOP = modeUnlock("blacktop")!;
/** The last tier: on sale after Falling Price games, whatever else is open. */
const DOWNHILL = modeUnlock("downhill")!;

/** Starting state: `n` saved games in `mode` against the CPU, years back (off every board), lost. */
const gamesIn = (userId: string, mode: string, n = MODE_UNLOCK_GAMES) =>
  addGames(
    Array.from({ length: n }, (_, i) => ({
      user_id: userId,
      mode,
      user_won: false,
      played_at: `2011-05-0${i + 1}T12:00:00Z`,
    })),
  );

/** Starting state: a signed-in player with `coins` and the cosmetics (and modes) they already own. */
const playerWith = (coins: number, owned: string[] = []) => playerWithProfile({ coins, purchased_cosmetics: owned });

/** Ending state: the player's coins and what they own, as stored. */
async function wallet(player: TestPlayer) {
  const row = await profileOf<{ coins: number; purchased_cosmetics: string[] }>(
    player.id,
    "coins, purchased_cosmetics",
  );
  return { coins: row.coins, owned: row.purchased_cosmetics };
}

const buy = (body: unknown, player?: TestPlayer | null) => POST(post("/api/purchase", body, player));

describe("buying a mode", { concurrency: true }, () => {
  // ── Happy path ──────────────────────────────────────────────────────────────

  test("a player who has put a mode on sale and can afford it buys it: its price is taken once and it's kept with what they own", async () => {
    const player = await playerWith(BLACKTOP.cost + 50, ["ring:TANGERINE"]);
    await gamesIn(player.id, "cpu");
    const res = await buy({ kind: "mode", id: "blacktop" }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await wallet(player), { coins: 50, owned: ["ring:TANGERINE", modeItem("blacktop")] });
  });

  test("a last-tier mode on sale (Falling Price games) can be bought with nothing before it open, for exactly its price", async () => {
    const player = await playerWith(DOWNHILL.cost);
    await gamesIn(player.id, "falling-price");
    assert.equal((await buy({ kind: "mode", id: "downhill" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 0, owned: [modeItem("downhill")] });
  });

  // ── Sad path: valid request, not allowed ────────────────────────────────────

  test("a player one coin short is refused (402), keeps their coins and gets no mode", async () => {
    const player = await playerWith(BLACKTOP.cost - 1);
    await gamesIn(player.id, "cpu");
    assert.deepEqual(await errorOf(await buy({ kind: "mode", id: "blacktop" }, player)), {
      status: 402,
      error: "Not enough coins",
    });
    assert.deepEqual(await wallet(player), { coins: BLACKTOP.cost - 1, owned: [] });
  });

  test("a mode already bought is refused (409) and charges nothing", async () => {
    const player = await playerWith(BLACKTOP.cost + 50, [modeItem("blacktop")]);
    assert.deepEqual(await errorOf(await buy({ kind: "mode", id: "blacktop" }, player)), {
      status: 409,
      error: "Blacktop is already open.",
    });
    assert.deepEqual(await wallet(player), { coins: BLACKTOP.cost + 50, owned: [modeItem("blacktop")] });
  });

  test("a mode not on sale yet (one game short in the mode before it) is refused (403), saying what's left, and charges nothing", async () => {
    const player = await playerWith(5000);
    await gamesIn(player.id, "cpu", MODE_UNLOCK_GAMES - 1);
    assert.deepEqual(await errorOf(await buy({ kind: "mode", id: "blacktop" }, player)), {
      status: 403,
      error: `Play ${MODE_UNLOCK_GAMES} Standard games to put Blacktop on sale.`,
    });
    assert.deepEqual(await wallet(player), { coins: 5000, owned: [] });
  });

  test("games in another mode don't put it on sale: Standard games don't sell Downhill (403)", async () => {
    const player = await playerWith(5000);
    await gamesIn(player.id, "cpu");
    assert.equal((await errorOf(await buy({ kind: "mode", id: "downhill" }, player))).status, 403);
    assert.deepEqual(await wallet(player), { coins: 5000, owned: [] });
  });

  test("Standard, open to everyone, isn't for sale (400)", async () => {
    const player = await playerWith(5000);
    assert.deepEqual(await errorOf(await buy({ kind: "mode", id: "standard" }, player)), {
      status: 400,
      error: "That mode isn't for sale.",
    });
    assert.deepEqual(await wallet(player), { coins: 5000, owned: [] });
  });

  test("a signed-out visitor can't buy a mode (401)", async () => {
    assert.equal((await errorOf(await buy({ kind: "mode", id: "blacktop" }, null))).status, 401);
  });

  // ── Invalid input ───────────────────────────────────────────────────────────

  test("an id that isn't a mode on the ladder (unknown, a page path, Perfect Team) isn't for sale (400) and charges nothing", async () => {
    const player = await playerWith(5000);
    for (const id of ["no-such-mode", "x-factor", "Blacktop", "perfect-team", ""]) {
      assert.deepEqual(
        await errorOf(await buy({ kind: "mode", id }, player)),
        { status: 400, error: "That mode isn't for sale." },
        JSON.stringify(id),
      );
    }
    assert.deepEqual(await wallet(player), { coins: 5000, owned: [] });
  });

  test("a body with no id, a non-text id, or that isn't JSON is refused (400) and charges nothing", async () => {
    const player = await playerWith(5000);
    for (const body of [{ kind: "mode" }, { kind: "mode", id: 5 }, { kind: "mode", id: ["blacktop"] }, "not json"]) {
      assert.deepEqual(
        await errorOf(await buy(body, player)),
        { status: 400, error: "Bad request." },
        JSON.stringify(body),
      );
    }
    assert.deepEqual(await wallet(player), { coins: 5000, owned: [] });
  });

  test("a price or userId in the body is ignored: the caller pays the mode's own price", async () => {
    const other = await playerWith(5000);
    const player = await playerWith(BLACKTOP.cost + 50);
    await gamesIn(player.id, "cpu");
    const res = await buy({ kind: "mode", id: "blacktop", cost: 0, price: 1, userId: other.id }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await wallet(player), { coins: 50, owned: [modeItem("blacktop")] });
    assert.deepEqual(await wallet(other), { coins: 5000, owned: [] });
  });
});
