import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import playersData from "@/content/players.json";
import { authedUser, HttpError } from "@/server/apiServer";
import { getAdminClient } from "@/server/supabaseAdmin";
import { COINS } from "@/domain/progression/coins";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import { getPoolCost, isPoolTierUnlocked } from "@/domain/progression/poolUnlocks";
import type { Player } from "@/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLAYER_IDS = new Set((playersData as Player[]).map((p) => p.id));

type Body = { kind: "pool"; id: string } | { kind: "cosmetic"; id: string };

/** Price of a cosmetic id ("jersey:<playerId>", "color:<id>", "ring:<id>"), or null if unknown. */
function cosmeticCost(id: string): number | null {
  const [type, key] = id.split(":");
  if (!key) return null;
  if (type === "jersey") return PLAYER_IDS.has(Number(key)) ? COINS.JERSEY_COST : null;
  if (type === "color") return NAME_COLORS[key]?.cost ?? null;
  if (type === "ring") return RINGS[key]?.cost ?? null;
  return null;
}

/**
 * Deduct `cost` and append `item` to the profile's `column`, unless already
 * owned. Compare-and-swap on the coin balance, so two purchases at once can't
 * both spend the same coins.
 */
async function buy(
  db: SupabaseClient,
  userId: string,
  column: "purchased_pools" | "purchased_cosmetics",
  item: string,
  cost: number,
): Promise<"bought" | "owned" | "poor"> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: profile } = await db.from("profiles").select(`coins, ${column}`).eq("id", userId).single();
    if (!profile) throw new HttpError(404, "Profile not found.");
    const row = profile as unknown as Record<string, unknown>;
    const owned = (row[column] as string[] | null) ?? [];
    if (owned.includes(item)) return "owned";
    const coins = Number(row.coins ?? 0);
    if (coins < cost) return "poor";
    const { data: updated } = await db
      .from("profiles")
      .update({ coins: coins - cost, [column]: [...owned, item] })
      .eq("id", userId)
      .eq("coins", coins)
      .select("id");
    if (updated && updated.length > 0) return "bought";
  }
  throw new HttpError(409, "Your balance changed. Try again.");
}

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

    let result: "bought" | "owned" | "poor";
    if (body.kind === "pool") {
      const cost = getPoolCost(body.id);
      if (cost <= 0) throw new HttpError(400, "That pool isn't for sale.");
      const [{ count: wins }, { data: profile }] = await Promise.all([
        db.from("games").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("user_won", true),
        db.from("profiles").select("unlocked_pools").eq("id", user.id).single(),
      ]);
      const unlocked = (profile?.unlocked_pools as string[] | null) ?? [];
      if (!isPoolTierUnlocked(body.id, wins ?? 0, unlocked)) throw new HttpError(403, "That pool is still locked.");
      result = await buy(db, user.id, "purchased_pools", body.id, cost);
    } else if (body.kind === "cosmetic") {
      const cost = cosmeticCost(body.id);
      if (cost === null) throw new HttpError(400, "Unknown item.");
      result = await buy(db, user.id, "purchased_cosmetics", body.id, cost);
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
