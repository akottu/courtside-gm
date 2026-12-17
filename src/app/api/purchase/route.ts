import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { buyItem, cosmeticCost, type BuyResult } from "@/server/shop";
import { getPoolCost, isPoolTierUnlocked } from "@/domain/progression/poolUnlocks";
import { MODE_UNLOCK_GAMES, modeItem, modeUnlock, playsWord } from "@/domain/progression/modeUnlocks";
import { modeStatusFor } from "@/server/modeUnlocks";
import { purchaseNeedsAchievement } from "@/domain/progression/achievements";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { kind: "pool"; id: string } | { kind: "cosmetic"; id: string } | { kind: "mode"; id: string };

/**
 * Buy a pool, cosmetic or mode with coins. The price is looked up here; the
 * browser only says what it wants to buy.
 */
export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  try {
    const user = await authedUser(db, request);
    const body = (await request.json().catch(() => null)) as Body | null;
    if (!body || typeof body.id !== "string") throw new HttpError(400, "Bad request.");

    let result: BuyResult;
    if (body.kind === "pool") {
      const cost = getPoolCost(body.id);
      if (cost <= 0) throw new HttpError(400, "That pool isn't for sale.");
      const [{ count: wins }, { data: profile }] = await Promise.all([
        db
          .from("games")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("user_won", true)
          .neq("mode", "group"),
        db.from("profiles").select("unlocked_pools").eq("id", user.id).single(),
      ]);
      const unlocked = (profile?.unlocked_pools as string[] | null) ?? [];
      if (!isPoolTierUnlocked(body.id, wins ?? 0, unlocked)) throw new HttpError(403, "That pool is still locked.");
      result = await buyItem(db, user.id, "purchased_pools", body.id, cost);
    } else if (body.kind === "cosmetic") {
      const cost = cosmeticCost(body.id);
      if (cost === null) throw new HttpError(400, "Unknown item.");
      // A Premium item unlocked by an achievement: the server's record of the GM's unlocks decides
      // (achievement_unlocks, kept by the bot pass from their whole history).
      const needs = purchaseNeedsAchievement(body.id);
      if (needs) {
        const { data: earned, error } = await db
          .from("achievement_unlocks")
          .select("achievement_id")
          .eq("user_id", user.id)
          .eq("achievement_id", needs.id)
          .maybeSingle();
        if (error) throw new HttpError(500, "Couldn't check your achievements. Try again.");
        if (!earned)
          throw new HttpError(403, `Earn "${needs.name}" first. A new unlock takes up to 20 minutes to be confirmed.`);
      }
      result = await buyItem(db, user.id, "purchased_cosmetics", body.id, cost);
    } else if (body.kind === "mode") {
      // A mode on sale: enough games in the one before it (src/domain/progression/modeUnlocks).
      const mode = modeUnlock(body.id);
      if (!mode || !mode.after) throw new HttpError(400, "That mode isn't for sale.");
      const status = (await modeStatusFor(db, user.id)).find((m) => m.id === body.id);
      if (status?.unlocked) throw new HttpError(409, `${mode.name} is already open.`);
      if (status && !status.forSale)
        throw new HttpError(
          403,
          `Play ${MODE_UNLOCK_GAMES} ${status.afterName} ${playsWord(mode.after, MODE_UNLOCK_GAMES)} to put ${mode.name} on sale.`,
        );
      result = await buyItem(db, user.id, "purchased_cosmetics", modeItem(body.id), mode.cost);
    } else {
      throw new HttpError(400, "Bad request.");
    }

    if (result === "poor") return NextResponse.json({ error: "Not enough coins" }, { status: 402 });
    if (result === "needs") return NextResponse.json({ error: "Buy the tier below first." }, { status: 409 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[purchase] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
