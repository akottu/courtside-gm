import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./apiServer";
import { cosmeticPrice } from "@/domain/progression/lockerSlots";
import { tierNeeds } from "@/domain/progression/cosmeticTiers";
import { purchasePieces } from "@/domain/progression/lockerSlots";

export type ShopColumn = "purchased_pools" | "purchased_cosmetics";
export type BuyResult = "bought" | "owned" | "poor" | "needs";

/**
 * Price of a cosmetic id at its tier ("jersey:<key>" for the locker's jerseys, "color:<id>", "ring:<id>",
 * premium ones and "@2" to "@5" upgrades too), or null if it isn't one for sale.
 */
export function cosmeticCost(id: string): number | null {
  return cosmeticPrice(id);
}

/**
 * Deduct `cost` and append `item` to the profile's `column` (with the rest of
 * its Premium set, if it's a set's piece: purchasePieces), unless already
 * owned, or (an upgrade to tier II to V) the tier below it isn't ("needs").
 * Compare-and-swap on the coin balance, so two purchases at once can't both
 * spend the same coins. Used by /api/purchase and by the AI GMs' shopping.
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
    // A Premium set's piece comes with the rest of the set (purchasePieces).
    const pieces = column === "purchased_cosmetics" ? purchasePieces(item) : [item];
    const missing = pieces.filter((piece) => !owned.includes(piece));
    if (missing.length === 0) return "owned";
    const needs = column === "purchased_cosmetics" ? tierNeeds(item) : null;
    if (needs && !owned.includes(needs)) return "needs";
    const coins = Number(row.coins ?? 0);
    if (coins < cost) return "poor";
    const { data: updated } = await db
      .from("profiles")
      .update({ coins: coins - cost, [column]: [...owned, ...missing] })
      .eq("id", userId)
      .eq("coins", coins)
      .select("id");
    if (updated && updated.length > 0) return "bought";
  }
  throw new HttpError(409, "Your balance changed. Try again.");
}
