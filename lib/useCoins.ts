"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { readCached, useIsoLayoutEffect, writeCached } from "./useCachedState";

interface CoinState {
  coins: number;
  purchasedPools: string[];
  purchasedCosmetics: string[];
  unlockedPools: string[];
  loading: boolean;
  refresh: () => void;
}

export function useCoins(): CoinState {
  const { user, loading: authLoading } = useAuth();
  const [coins, setCoins] = useState(0);
  const [purchasedPools, setPurchasedPools] = useState<string[]>([]);
  const [purchasedCosmetics, setPurchasedCosmetics] = useState<string[]>([]);
  const [unlockedPools, setUnlockedPools] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Last known balance shows at once (loading stays true until the real one is in).
  useIsoLayoutEffect(() => {
    if (!user) return;
    const c = readCached<{ coins: number; pools: string[]; cosmetics: string[]; unlocked: string[] }>(
      `coins:${user.id}`,
    );
    if (c) {
      setCoins(c.coins);
      setPurchasedPools(c.pools);
      setPurchasedCosmetics(c.cosmetics);
      setUnlockedPools(c.unlocked);
    }
  }, [user?.id]);

  const load = useCallback(async () => {
    // Still finding out who you are: not "signed out with nothing unlocked" yet.
    if (authLoading) return;
    if (!user || !supabase) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("coins, purchased_pools, purchased_cosmetics, unlocked_pools")
      .eq("id", user.id)
      .single();

    if (data) {
      setCoins((data.coins as number) ?? 0);
      setPurchasedPools((data.purchased_pools as string[]) ?? []);
      setPurchasedCosmetics((data.purchased_cosmetics as string[]) ?? []);
      setUnlockedPools((data.unlocked_pools as string[]) ?? []);
      writeCached(`coins:${user.id}`, {
        coins: (data.coins as number) ?? 0,
        pools: (data.purchased_pools as string[]) ?? [],
        cosmetics: (data.purchased_cosmetics as string[]) ?? [],
        unlocked: (data.unlocked_pools as string[]) ?? [],
      });
    }
    setLoading(false);
  }, [user, authLoading]);

  useEffect(() => {
    void load();
  }, [load]);

  return { coins, purchasedPools, purchasedCosmetics, unlockedPools, loading, refresh: load };
}
