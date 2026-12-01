import { NextResponse } from "next/server";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { buyItem, cosmeticCost, type BuyResult } from "@/server/shop";
import { getPoolCost, isPoolTierUnlocked } from "@/domain/progression/poolUnlocks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { kind: "pool"; id: string } | { kind: "cosmetic"; id: string };

/**
 * Buy a pool or cosmetic with coins. The price is looked up here; the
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
        db.from("games").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("user_won", true),
        db.from("profiles").select("unlocked_pools").eq("id", user.id).single(),
      ]);
      const unlocked = (profile?.unlocked_pools as string[] | null) ?? [];
      if (!isPoolTierUnlocked(body.id, wins ?? 0, unlocked)) throw new HttpError(403, "That pool is still locked.");
      result = await buyItem(db, user.id, "purchased_pools", body.id, cost);
    } else if (body.kind === "cosmetic") {
      const cost = cosmeticCost(body.id);
      if (cost === null) throw new HttpError(400, "Unknown item.");
      result = await buyItem(db, user.id, "purchased_cosmetics", body.id, cost);
    } else {
      throw new HttpError(400, "Bad request.");
    }

    if (result === "poor") return NextResponse.json({ error: "Not enough coins" }, { status: 402 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[purchase] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
