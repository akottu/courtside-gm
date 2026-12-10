"use client";

import { isPoolUnlocked } from "@/domain/progression/poolUnlocks";
import { useCoins } from "./useCoins";
import { useWins } from "./useWins";

/**
 * Whether this player can play a pool (wins, purchases, unlocks): what a
 * random pool is drawn from, since the server refuses the others.
 */
export function usePoolAccess(): (poolId: string) => boolean {
  const { wins } = useWins();
  const { purchasedPools, unlockedPools } = useCoins();
  return (poolId) => isPoolUnlocked(poolId, wins, purchasedPools, unlockedPools);
}
