import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import playersData from "@/content/players.json";
import { HttpError } from "./apiServer";
import { COINS } from "@/domain/progression/coins";
import { NAME_COLORS, RINGS } from "@/domain/progression/cosmetics";
import type { Player } from "@/domain/types";

const PLAYER_IDS = new Set((playersData as Player[]).map((p) => p.id));

export type ShopColumn = "purchased_pools" | "purchased_cosmetics";
export type BuyResult = "bought" | "owned" | "poor";

/** Price of a cosmetic id ("jersey:<playerId>", "color:<id>", "ring:<id>"), or null if unknown. */
export function cosmeticCost(id: string): number | null {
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
 * both spend the same coins. Used by /api/purchase and by the AI GMs' shopping.
 */
export async function buyItem(
  db: SupabaseClient,
  userId: string,
  column: ShopColumn,
  item: string,
  cost: number,
): Promise<BuyResult> {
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
