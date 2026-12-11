"use client";

import { useCallback, useMemo, useState } from "react";
import { buyPool } from "@/data/purchases";
import { isPoolUnlocked } from "@/domain/progression/poolUnlocks";
import { poolShop, type PoolShop } from "@/domain/progression/shop";
import { useCoins } from "./useCoins";
import { useWins } from "./useWins";

export interface PoolShopState {
  shop: PoolShop;
  coins: number;
  loading: boolean;
  /** The pool being bought, if any. */
  buying: string | null;
  /** Buys a pool; resolves to an error message, or null when it worked. */
  buy: (poolId: string) => Promise<string | null>;
  /** Whether the player owns a pool (unlocked and bought, or free). */
  canPlay: (poolId: string) => boolean;
}

/** Where every pool stands for the signed-in player, and buying one (src/domain/progression/shop). */
export function usePoolShop(): PoolShopState {
  const { wins, loading: winsLoading } = useWins();
  const { coins, purchasedPools, unlockedPools, loading: coinsLoading, refresh } = useCoins();
  const [buying, setBuying] = useState<string | null>(null);
  const shop = useMemo(() => poolShop(wins, purchasedPools, unlockedPools), [wins, purchasedPools, unlockedPools]);
  const buy = useCallback(
    async (poolId: string) => {
      setBuying(poolId);
      const res = await buyPool(poolId);
      // Either way the balance may have moved (a refusal can mean it was spent elsewhere).
      refresh();
      setBuying(null);
      return res.ok ? null : res.error;
    },
    [refresh],
  );
  const canPlay = useCallback(
    (poolId: string) => isPoolUnlocked(poolId, wins, purchasedPools, unlockedPools),
    [wins, purchasedPools, unlockedPools],
  );
  return { shop, coins, loading: winsLoading || coinsLoading, buying, buy, canPlay };
}
