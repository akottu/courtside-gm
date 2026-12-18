"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { supabase } from "@/data/supabase";
import { fetchMyProfile } from "@/data/myProfile";
import { readCached, useIsoLayoutEffect, writeCached } from "./useCachedState";

interface CoinState {
  coins: number;
  purchasedPools: string[];
  purchasedCosmetics: string[];
  unlockedPools: string[];
  loading: boolean;
  refresh: () => void;
}

type CoinData = { coins: number; pools: string[]; cosmetics: string[]; unlocked: string[] };

/**
 * Every mounted useCoins copy (the header, the page, a picker…). A load in any one of
 * them hands the fresh balance to all, so a purchase that refreshes the page's copy
 * also updates the header's.
 */
const copies = new Set<(userId: string, data: CoinData) => void>();

export function useCoins(): CoinState {
  const { user, loading: authLoading } = useAuth();
  const [coins, setCoins] = useState(0);
  const [purchasedPools, setPurchasedPools] = useState<string[]>([]);
  const [purchasedCosmetics, setPurchasedCosmetics] = useState<string[]>([]);
  const [unlockedPools, setUnlockedPools] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((c: CoinData) => {
    setCoins(c.coins);
    setPurchasedPools(c.pools);
    setPurchasedCosmetics(c.cosmetics);
    setUnlockedPools(c.unlocked);
  }, []);

  // Last known balance shows at once (loading stays true until the real one is in).
  useIsoLayoutEffect(() => {
    if (!user) return;
    const c = readCached<CoinData>(`coins:${user.id}`);
    if (c) apply(c);
  }, [user?.id]);

  // Take the balance any other copy loads for this player.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const id = userId;
    const take = (userId: string, c: CoinData) => {
      if (userId !== id) return;
      apply(c);
      setLoading(false);
    };
    copies.add(take);
    return () => {
      copies.delete(take);
    };
  }, [userId, apply]);

  const load = useCallback(
    async (fresh = false) => {
      // Still finding out who you are: not "signed out with nothing unlocked" yet.
      if (authLoading) return;
      if (!userId || !supabase) {
        setLoading(false);
        return;
      }
      // Coins and purchases are private: only get_my_profile() returns them. Every copy of this hook on a page
      // shares one fetch (fetchMyProfile); a refresh after a purchase or a game asks again.
      const { data } = await fetchMyProfile(supabase, userId, { fresh });

      if (data) {
        const c: CoinData = {
          coins: (data.coins as number) ?? 0,
          pools: (data.purchased_pools as string[]) ?? [],
          cosmetics: (data.purchased_cosmetics as string[]) ?? [],
          unlocked: (data.unlocked_pools as string[]) ?? [],
        };
        apply(c);
        writeCached(`coins:${userId}`, c);
        for (const take of Array.from(copies)) take(userId, c);
      }
      setLoading(false);
    },
    [userId, authLoading, apply],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);
  return { coins, purchasedPools, purchasedCosmetics, unlockedPools, loading, refresh };
}
