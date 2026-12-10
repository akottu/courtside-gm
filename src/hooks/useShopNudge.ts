"use client";

import { useMemo } from "react";
import { affordableUnlocks, type Affordable } from "@/domain/progression/shop";
import { useAuth } from "./AuthContext";
import { useKnownModeStatuses } from "./useModeStatuses";
import { usePoolShop } from "./usePoolShop";

/**
 * What the signed-in player could open with their coins right now (cheapest
 * first), for the line under a game's results. Empty while loading, signed out,
 * or when nothing is in reach. Modes count only once their statuses are loaded
 * (New game loads them); this never fetches them itself.
 */
export function useShopNudge(): Affordable[] {
  const { user } = useAuth();
  const { shop, coins, loading } = usePoolShop();
  const modes = useKnownModeStatuses();
  return useMemo(
    () => (!user || loading ? [] : affordableUnlocks(coins, shop.ready, modes)),
    [user, loading, coins, shop.ready, modes],
  );
}
