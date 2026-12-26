/**
 * Action: a signed-in player buys a cosmetic (a ring, a name color or a jersey, a Premium ring or name color, or a
 * Premium court or banner) or a higher tier of any of them
 * with coins (POST /api/purchase, { kind: "cosmetic", id }). Runs against the
 * local Supabase stack: real sign-in, real database, the real route.
 */
import { test, before, describe } from "node:test";
import assert from "node:assert/strict";
import { COINS } from "@/domain/progression/coins";
import { cosmeticPrice, tierOnePrice } from "@/domain/progression/lockerSlots";
import { errorOf, post, useLocalStack, type TestPlayer } from "../../helpers/localSupabase";
import { earnAchievements, playerWithProfile, profileOf, raceBefore, writeTo } from "../../helpers/economyApi";

const { admin } = useLocalStack();
// Imported after useLocalStack(): the route's admin client reads the local stack's settings on first use.
let POST: (request: Request) => Promise<Response>;
before(async () => {
  ({ POST } = await import("@/app/api/purchase/route"));
});

const RING = "ring:TANGERINE";
const RING_COST = tierOnePrice("ring", "TANGERINE")!;
const COLOR = "color:ATL";
const COLOR_COST = tierOnePrice("color", "ATL")!;
/** Michael Jordan's jersey (players.json id 1): a Galaxy jersey, at the Galaxy price. */
const JERSEY = "jersey:1";
const JERSEY_COST = tierOnePrice("jersey", "1")!;

/** Starting state: a signed-in player with `coins` and the cosmetics they already own. */
const playerWith = (coins: number, owned: string[] = []) => playerWithProfile({ coins, purchased_cosmetics: owned });

/** Ending state: the player's coins and cosmetics, as stored. */
async function wallet(player: TestPlayer | string) {
  const id = typeof player === "string" ? player : player.id;
  const row = await profileOf<{ coins: number; purchased_cosmetics: string[] }>(id, "coins, purchased_cosmetics");
  return { coins: row.coins, cosmetics: row.purchased_cosmetics };
}

const buy = (body: unknown, player?: TestPlayer | null) => POST(post("/api/purchase", body, player));

/** The route's compare-and-swap write on the player's balance. */
const balanceWrite = (player: TestPlayer) => writeTo("profiles", "PATCH", "coins", ["id", player.id]);

// The tests share no rows, so they run side by side; the race tests, which wrap fetch, run alone after them.
describe("buying a cosmetic", { concurrency: true }, () => {
  // ── Happy path ────────────────────────────────────────────────────────────────

  test("a player who can afford a ring buys it: it's theirs and its price is taken once", async () => {
    const player = await playerWith(RING_COST + 40);
    const res = await buy({ kind: "cosmetic", id: RING }, player);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(await wallet(player), { coins: 40, cosmetics: [RING] });
  });

  test("a name color and a jersey are each charged their own price and added to what the player owns", async () => {
    const player = await playerWith(COLOR_COST + JERSEY_COST + 10, [RING]);
    assert.equal((await buy({ kind: "cosmetic", id: COLOR }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: JERSEY_COST + 10, cosmetics: [RING, COLOR] });
    assert.equal((await buy({ kind: "cosmetic", id: JERSEY }, player)).status, 200);
    assert.deepEqual(await wallet(player), {
      coins: 10,
      cosmetics: [RING, COLOR, JERSEY],
    });
  });

  test("a price, cost or userId in the body is ignored: the signed-in player pays the item's own price", async () => {
    const buyer = await playerWith(1000);
    const bystander = await playerWith(1000);
    const res = await buy({ kind: "cosmetic", id: RING, price: 1, cost: 1, userId: bystander.id }, buyer);
    assert.equal(res.status, 200);
    assert.deepEqual(await wallet(buyer), { coins: 1000 - RING_COST, cosmetics: [RING] });
    assert.deepEqual(await wallet(bystander), { coins: 1000, cosmetics: [] });
  });

  // ── Sad path: valid request, not allowed ──────────────────────────────────────

  test("a player one coin short is refused (402) and keeps their coins", async () => {
    const player = await playerWith(RING_COST - 1);
    assert.deepEqual(await errorOf(await buy({ kind: "cosmetic", id: RING, price: 0 }, player)), {
      status: 402,
      error: "Not enough coins",
    });
    assert.deepEqual(await wallet(player), { coins: RING_COST - 1, cosmetics: [] });
  });

  test("buying a cosmetic the player already owns charges nothing and doesn't add it twice", async () => {
    const player = await playerWith(1000, [RING]);
    assert.equal((await buy({ kind: "cosmetic", id: RING }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 1000, cosmetics: [RING] });
  });

  test("a premium set's court is bought once its achievement is earned, and upgraded on its own", async () => {
    const [I, II] = COINS.PREMIUM_PRICES;
    const player = await playerWith(I + II + 7);
    await earnAchievements(player.id, ["won-500"]); // the set's achievement (Win 500 series)
    assert.equal((await buy({ kind: "cosmetic", id: "court:set-dynasty" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: II + 7, cosmetics: ["court:set-dynasty"] });
    assert.equal((await buy({ kind: "cosmetic", id: "court:set-dynasty@2" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 7, cosmetics: ["court:set-dynasty", "court:set-dynasty@2"] });
  });

  test("a Premium name color is just bought, with no achievement, at its own price, and comes on its own", async () => {
    const [I, II] = COINS.NAME_PRICES.premium;
    const player = await playerWith(I + II + 3);
    assert.equal((await buy({ kind: "cosmetic", id: "color:dynasty" }, player)).status, 200);
    assert.equal((await buy({ kind: "cosmetic", id: "color:dynasty@2" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 3, cosmetics: ["color:dynasty", "color:dynasty@2"] });
  });

  test("a Premium ring is just bought, with no achievement, at its own price, and comes on its own", async () => {
    const [I, II] = COINS.RING_PRICES.premium;
    const player = await playerWith(I + II + 3);
    assert.equal((await buy({ kind: "cosmetic", id: "ring:dynasty" }, player)).status, 200);
    assert.equal((await buy({ kind: "cosmetic", id: "ring:dynasty@2" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 3, cosmetics: ["ring:dynasty", "ring:dynasty@2"] });
  });

  test("a Premium banner is just bought, with no achievement, at its own price, and comes on its own", async () => {
    const [I, II] = COINS.BANNER_PRICES.premium;
    const player = await playerWith(I + II + 3);
    assert.equal((await buy({ kind: "cosmetic", id: "header:dynasty" }, player)).status, 200);
    assert.equal((await buy({ kind: "cosmetic", id: "header:dynasty@2" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 3, cosmetics: ["header:dynasty", "header:dynasty@2"] });
  });

  test("a set's retired banner isn't for sale (400) and charges nothing", async () => {
    const player = await playerWith(COINS.PREMIUM_PRICES[0]);
    await earnAchievements(player.id, ["won-1000"]);
    assert.equal((await errorOf(await buy({ kind: "cosmetic", id: "header:set-gold" }, player))).status, 400);
    assert.deepEqual(await wallet(player), { coins: COINS.PREMIUM_PRICES[0], cosmetics: [] });
  });

  test("a court and a banner are bought at their own prices", async () => {
    const player = await playerWith(tierOnePrice("court", "BOS")! + tierOnePrice("header", "aurora")!);
    assert.equal((await buy({ kind: "cosmetic", id: "court:BOS" }, player)).status, 200);
    assert.equal((await buy({ kind: "cosmetic", id: "header:aurora" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 0, cosmetics: ["court:BOS", "header:aurora"] });
  });

  test("a solid ring, a jersey and a court each upgrade to II, then III, at their own tier prices", async () => {
    const items = [RING, JERSEY, "court:BOS"];
    const steps = items.flatMap((id) => [`${id}@2`, `${id}@3`]);
    const cost = steps.reduce((sum, id) => sum + cosmeticPrice(id)!, 0);
    const player = await playerWith(cost + 3, items);
    for (const id of steps) assert.equal((await buy({ kind: "cosmetic", id }, player)).status, 200, id);
    assert.deepEqual(await wallet(player), { coins: 3, cosmetics: [...items, ...steps] });
    assert.equal(cosmeticPrice(`${RING}@2`), COINS.RING_PRICES.solid[1]);
  });

  test("a jersey goes on past III: IV and V, each at its own tier price; past V isn't for sale", async () => {
    const steps = [`${JERSEY}@4`, `${JERSEY}@5`];
    const owned = [JERSEY, `${JERSEY}@2`, `${JERSEY}@3`];
    const cost = steps.reduce((sum, id) => sum + cosmeticPrice(id)!, 0);
    const player = await playerWith(cost + 1, owned);
    for (const id of steps) assert.equal((await buy({ kind: "cosmetic", id }, player)).status, 200, id);
    assert.deepEqual(await wallet(player), { coins: 1, cosmetics: [...owned, ...steps] });
    assert.equal((await errorOf(await buy({ kind: "cosmetic", id: `${JERSEY}@6` }, player))).status, 400, "no tier VI");
  });

  test("a court goes on to IV and V too, each needing the tier below", async () => {
    const owned = ["court:BOS", "court:BOS@2", "court:BOS@3"];
    const cost = cosmeticPrice("court:BOS@4")! + cosmeticPrice("court:BOS@5")!;
    const player = await playerWith(cost, owned);
    assert.equal((await errorOf(await buy({ kind: "cosmetic", id: "court:BOS@5" }, player))).status, 409, "IV first");
    for (const id of ["court:BOS@4", "court:BOS@5"])
      assert.equal((await buy({ kind: "cosmetic", id }, player)).status, 200, id);
    assert.deepEqual(await wallet(player), { coins: 0, cosmetics: [...owned, "court:BOS@4", "court:BOS@5"] });
  });

  test("another of a legend's jerseys (Kobe's #8) is bought as its own jersey at the jersey price", async () => {
    const player = await playerWith(tierOnePrice("jersey", "12-lakers-8")! + 5, ["jersey:12"]);
    assert.equal((await buy({ kind: "cosmetic", id: "jersey:12-lakers-8" }, player)).status, 200);
    assert.deepEqual(await wallet(player), { coins: 5, cosmetics: ["jersey:12", "jersey:12-lakers-8"] });
  });

  test("a Premium item whose achievement the server hasn't recorded is refused (403) and charges nothing", async () => {
    // The browser may think it's earned (its own count of the latest games); the server's record decides.
    const player = await playerWith(COINS.PREMIUM_PRICES[0], []);
    await earnAchievements(player.id, ["won-1"]); // some other achievement
    const err = await errorOf(await buy({ kind: "cosmetic", id: "court:usa" }, player));
    assert.equal(err.status, 403);
    assert.match(err.error, /^Earn "Well Rounded" first\./);
    assert.deepEqual(await wallet(player), { coins: COINS.PREMIUM_PRICES[0], cosmetics: [] });
  });

  test("a jersey's tier II without the jersey is refused (409) and charges nothing", async () => {
    const player = await playerWith(50_000, [RING]);
    assert.equal((await errorOf(await buy({ kind: "cosmetic", id: `${JERSEY}@2` }, player))).status, 409);
    assert.deepEqual(await wallet(player), { coins: 50_000, cosmetics: [RING] });
  });

  test("an upgrade without the tier below is refused (409) and charges nothing", async () => {
    const player = await playerWith(50_000, ["ring:dynasty"]);
    const res = await buy({ kind: "cosmetic", id: "ring:dynasty@3" }, player);
    assert.equal((await errorOf(res)).status, 409);
    assert.deepEqual(await wallet(player), { coins: 50_000, cosmetics: ["ring:dynasty"] });
  });

  test("a signed-out visitor can't buy (401)", async () => {
    assert.equal((await errorOf(await buy({ kind: "cosmetic", id: RING }, null))).status, 401);
  });

  // ── Invalid input ─────────────────────────────────────────────────────────────

  test("a body that isn't JSON, has no id or a non-text id, or names an unknown kind is refused (400)", async () => {
    const player = await playerWith(1000);
    for (const body of ["{not json", { kind: "cosmetic" }, { kind: "cosmetic", id: 42 }, { kind: "coins", id: RING }]) {
      assert.equal((await errorOf(await buy(body, player))).status, 400, JSON.stringify(body));
    }
    assert.deepEqual(await wallet(player), { coins: 1000, cosmetics: [] });
  });

  test("an unknown cosmetic id is refused (400) and charges nothing", async () => {
    const player = await playerWith(1000);
    for (const id of [
      "ring:no-such-ring",
      "color:nope",
      "jersey:999999999",
      "jersey:999999999@2",
      "jersey:12-lakers-9",
      "ring:TANGERINE@6",
      "ring:bronze",
      "hat:bronze",
      "ring",
    ]) {
      assert.deepEqual(await errorOf(await buy({ kind: "cosmetic", id }, player)), {
        status: 400,
        error: "Unknown item.",
      });
    }
    assert.deepEqual(await wallet(player), { coins: 1000, cosmetics: [] });
  });
});

// ── Sad path: another write to the balance gets there first ────────────────────

describe("buying a cosmetic while the balance changes", () => {
  test("when the balance changes once just before the purchase is written, it's bought on the new balance", async () => {
    const player = await playerWith(1000);
    let competing = 0;
    let res: Response | undefined;
    const writes = await raceBefore(
      balanceWrite(player),
      async () => {
        // Another of the player's tabs earns 7 coins first, once.
        if (competing++ > 0) return;
        const { error } = await admin.from("profiles").update({ coins: 1007 }).eq("id", player.id);
        if (error) throw new Error(error.message);
      },
      async () => {
        res = await buy({ kind: "cosmetic", id: RING }, player);
      },
    );
    assert.equal(res!.status, 200);
    assert.equal(writes, 2, "the first write loses the race, the second goes through");
    assert.deepEqual(await wallet(player), { coins: 1007 - RING_COST, cosmetics: [RING] });
  });

  test("when the balance keeps changing underneath, it gives up after three tries (409) and buys nothing", async () => {
    // Enough for the ring however many coins the other requests spend.
    const start = RING_COST + 100;
    const player = await playerWith(start);
    let coins = start;
    let res: Response | undefined;
    const writes = await raceBefore(
      balanceWrite(player),
      async () => {
        // Every time, another request spends a coin first.
        coins -= 1;
        const { error } = await admin.from("profiles").update({ coins }).eq("id", player.id);
        if (error) throw new Error(error.message);
      },
      async () => {
        res = await buy({ kind: "cosmetic", id: RING }, player);
      },
    );
    assert.deepEqual(await errorOf(res!), { status: 409, error: "Your balance changed. Try again." });
    assert.equal(writes, 3, "three tries, then stop");
    assert.deepEqual(await wallet(player), { coins: start - 3, cosmetics: [] });
  });
});
